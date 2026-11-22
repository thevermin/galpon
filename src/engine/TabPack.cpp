#include "TabPack.h"
#include <juce_graphics/juce_graphics.h>
#include "Feedpak.h"
#include "Yaml.h"

namespace galpon
{
namespace TabPack
{
namespace
{
    constexpr const char* tabFile = "galpon_tab.json";

    /** Every file in a pack (zip or folder), by its path inside the pack. */
    juce::Result readAll (const juce::File& pack, std::vector<std::pair<juce::String, juce::MemoryBlock>>& out)
    {
        if (pack.isDirectory())
        {
            for (auto& f : pack.findChildFiles (juce::File::findFiles, true, "*", juce::File::FollowSymlinks::no))
            {
                juce::MemoryBlock mb;
                if (! f.loadFileAsData (mb)) return juce::Result::fail ("No pude leer " + f.getFileName());
                out.emplace_back (f.getRelativePathFrom (pack).replaceCharacter ('\\', '/'), std::move (mb));
            }
            return juce::Result::ok();
        }
        juce::ZipFile zip (pack);
        if (zip.getNumEntries() == 0) return juce::Result::fail (juce::String (u8"No pude abrir la canción original"));
        juce::String prefix;
        for (int i = 0; i < zip.getNumEntries(); ++i)
        {
            const auto name = zip.getEntry (i)->filename.replaceCharacter ('\\', '/');
            if (name == "manifest.yaml" || name.endsWith ("/manifest.yaml"))
            {
                const auto p = name.containsChar ('/') ? name.upToLastOccurrenceOf ("/", true, false) : juce::String();
                if (prefix.isEmpty() || p.length() < prefix.length()) prefix = p;
                if (p.isEmpty()) { prefix = {}; break; }
            }
        }
        for (int i = 0; i < zip.getNumEntries(); ++i)
        {
            auto name = zip.getEntry (i)->filename.replaceCharacter ('\\', '/');
            if (name.endsWith ("/") || ! name.startsWith (prefix)) continue;
            std::unique_ptr<juce::InputStream> in (zip.createStreamForEntry (i));
            if (in == nullptr) continue;
            juce::MemoryBlock mb;
            in->readIntoMemoryBlock (mb);
            out.emplace_back (name.substring (prefix.length()), std::move (mb));
        }
        return juce::Result::ok();
    }

    bool encodeOgg (const juce::AudioBuffer<float>& b, double rate, juce::MemoryBlock& out)
    {
        juce::OggVorbisAudioFormat ogg;
        auto* stream = new juce::MemoryOutputStream (out, false);
        std::unique_ptr<juce::AudioFormatWriter> w (ogg.createWriterFor (stream, rate, (unsigned int) b.getNumChannels(), 16, {}, 4));
        if (w == nullptr) { delete stream; return false; }
        return w->writeFromAudioSampleBuffer (b, 0, b.getNumSamples());
    }

    juce::var obj (std::initializer_list<std::pair<const char*, juce::var>> kv)
    {
        auto* o = new juce::DynamicObject();
        for (auto& [k, v] : kv) o->setProperty (k, v);
        return juce::var (o);
    }

    juce::String safeId (const juce::String& s)
    {
        auto id = s.toLowerCase().retainCharacters ("abcdefghijklmnopqrstuvwxyz0123456789_-");
        return id.isEmpty() ? juce::String ("part") : id;
    }
}

bool madeByEditor (const juce::File& pack)
{
    Feedpak p;
    if (p.open (pack).failed()) return false;
    juce::MemoryBlock mb;
    return p.readBytes (tabFile, mb).wasOk();
}

juce::File save (const juce::var& args, const juce::File& library, const Render& render, juce::String& error)
{
    const juce::File source (args["source"].toString());
    const bool editing = args["source"].toString().isNotEmpty() && source.exists();
    juce::var manifest (new juce::DynamicObject());
    std::vector<std::pair<juce::String, juce::MemoryBlock>> files;     // what the new pack holds
    juce::StringArray drop { "manifest.yaml", tabFile };
    bool overwrite = false;
    size_t fromSource = 0;     // files[0 .. fromSource) came from the pack being edited

    if (editing)
    {
        Feedpak old;
        if (auto r = old.open (source); r.failed()) { error = r.getErrorMessage(); return {}; }
        // keep everything the old manifest says (other tools' fields too), then change what the editor owns
        manifest = juce::JSON::parse (juce::JSON::toString (old.manifest()));
        if (! manifest.isObject()) manifest = juce::var (new juce::DynamicObject());
        if (auto* arrs = old.manifest()["arrangements"].getArray())
            for (auto& a : *arrs) drop.add (a["file"].toString());
        if (auto tl = old.manifest()["song_timeline"].toString(); tl.isNotEmpty()) drop.add (tl);
        juce::MemoryBlock mb;
        overwrite = old.readBytes (tabFile, mb).wasOk() && source.existsAsFile();
        if (auto r = readAll (source, files); r.failed()) { error = r.getErrorMessage(); return {}; }
        fromSource = files.size();
    }
    auto* m = manifest.getDynamicObject();
    auto setOrRemove = [&] (const char* key, const juce::var& v)
    {
        if (v.isVoid() || v.toString().isEmpty() || (v.isInt() && (int) v == 0)) m->removeProperty (key);
        else m->setProperty (key, v);
    };
    if (! m->hasProperty ("feedpak_version")) m->setProperty ("feedpak_version", "1.14.0");
    const auto title = args["title"].toString().trim().isEmpty() ? juce::String (u8"Sin título") : args["title"].toString().trim();
    m->setProperty ("title", title);
    setOrRemove ("artist", args["artist"].toString().trim());
    setOrRemove ("album", args["album"].toString().trim());
    setOrRemove ("year", (int) args["year"]);
    if ((double) args["duration"] > 0) m->setProperty ("duration", std::round ((double) args["duration"] * 1000.0) / 1000.0);

    // ---- audio
    const juce::File backing (args["backingFile"].toString());
    const bool newBacking = args["backingFile"].toString().isNotEmpty() && backing.existsAsFile();
    juce::Array<juce::var> stems;
    if (auto* old = m->getProperty ("stems").getArray())
        for (auto& s : *old) stems.add (s);
    // stems the editor rendered last time are rendered again (the tab changed); a real recording stays
    const bool onlyRendered = std::all_of (stems.begin(), stems.end(), [] (const juce::var& s) { auto id = s["id"].toString(); return id == "guide" || id == "click"; });
    if (newBacking || onlyRendered)
    {
        for (auto& s : stems) drop.add (s["file"].toString());
        stems.clear();
    }
    if (newBacking)
    {
        juce::MemoryBlock mb;
        if (! backing.loadFileAsData (mb)) { error = "No pude leer " + backing.getFileName(); return {}; }
        const auto path = "stems/full" + backing.getFileExtension().toLowerCase();
        drop.add (path);
        files.emplace_back (path, std::move (mb));
        stems.add (obj ({ { "id", "full" }, { "file", path }, { "default", true } }));
        m->removeProperty ("original_audio");
    }
    else if (stems.isEmpty() && m->getProperty ("original_audio").toString().isEmpty())
    {
        const double length = juce::jlimit (1.0, 1800.0, (double) args["duration"] + 2.0);
        juce::AudioBuffer<float> guide (2, (int) (length * 48000.0)), click (2, (int) (length * 48000.0));
        guide.clear(); click.clear();
        if (render) render (guide, click);
        juce::MemoryBlock g, c;
        if (! encodeOgg (guide, 48000.0, g) || ! encodeOgg (click, 48000.0, c)) { error = "No pude crear el audio de la guitarra"; return {}; }
        files.emplace_back ("stems/guide.ogg", std::move (g));
        files.emplace_back ("stems/click.ogg", std::move (c));
        stems.add (obj ({ { "id", "guide" }, { "name", juce::String (u8"Guitarra (de la tablatura)") }, { "file", "stems/guide.ogg" }, { "default", true } }));
        stems.add (obj ({ { "id", "click" }, { "name", "Click" }, { "file", "stems/click.ogg" }, { "default", false } }));
    }
    m->setProperty ("stems", stems);

    // ---- cover
    if (const juce::File coverFile (args["cover"].toString()); args["cover"].toString().isNotEmpty() && coverFile.existsAsFile())
    {
        auto img = juce::ImageFileFormat::loadFrom (coverFile);
        if (img.isValid())
        {
            const int side = juce::jmin (512, juce::jmax (img.getWidth(), img.getHeight()));
            juce::Image sq (juce::Image::ARGB, side, side, true);
            {
                juce::Graphics gr (sq);
                gr.drawImage (img, juce::Rectangle<float> (0, 0, (float) side, (float) side), juce::RectanglePlacement::centred | juce::RectanglePlacement::fillDestination);
            }
            juce::MemoryBlock mb;
            juce::MemoryOutputStream mo (mb, false);
            juce::PNGImageFormat png;
            if (png.writeImageToStream (sq, mo))
            {
                mo.flush();
                if (auto oldCover = m->getProperty ("cover").toString(); oldCover.isNotEmpty()) drop.add (oldCover);
                drop.add ("cover.png");
                files.emplace_back ("cover.png", std::move (mb));
                m->setProperty ("cover", "cover.png");
            }
        }
    }

    // ---- the chart
    juce::Array<juce::var> arrList;
    juce::StringArray ids;
    if (auto* arrs = args["arrangements"].getArray())
        for (auto& a : *arrs)
        {
            auto id = safeId (a["id"].toString());
            for (int k = 2; ids.contains (id); ++k) id = safeId (a["id"].toString()) + juce::String (k);
            ids.add (id);
            const auto path = "arrangements/" + id + ".json";
            drop.add (path);
            const auto text = juce::JSON::toString (a["json"], true);
            juce::MemoryBlock mb (text.toRawUTF8(), text.getNumBytesAsUTF8());
            files.emplace_back (path, std::move (mb));
            int notes = 0, events = 0;
            events += a["json"]["notes"].size() + a["json"]["chords"].size();
            notes += a["json"]["notes"].size();
            if (auto* cs = a["json"]["chords"].getArray()) for (auto& c : *cs) notes += c["notes"].size();
            juce::Array<juce::var> tuning;
            if (auto* t = a["tuning"].getArray()) for (auto& x : *t) tuning.add ((int) x);
            arrList.add (obj ({ { "id", id }, { "name", a["name"].toString() }, { "file", path }, { "type", a["type"].toString() == "bass" ? "bass" : "guitar" },
                                { "tuning", tuning }, { "capo", (int) a["capo"] }, { "event_count", events }, { "note_count", notes } }));
        }
    if (arrList.isEmpty()) { error = u8"La canción no tiene ninguna parte"; return {}; }
    m->setProperty ("arrangements", arrList);
    {
        auto timeline = obj ({ { "version", 1 }, { "beats", args["timeline"]["beats"] }, { "sections", args["timeline"]["sections"] } });
        const auto text = juce::JSON::toString (timeline, true);
        drop.add ("song_timeline.json");
        files.emplace_back ("song_timeline.json", juce::MemoryBlock (text.toRawUTF8(), text.getNumBytesAsUTF8()));
        m->setProperty ("song_timeline", "song_timeline.json");
    }
    {
        const auto text = juce::JSON::toString (args["tab"], true);
        files.emplace_back (tabFile, juce::MemoryBlock (text.toRawUTF8(), text.getNumBytesAsUTF8()));
    }
    const auto yaml = toYaml (manifest);
    files.emplace_back ("manifest.yaml", juce::MemoryBlock (yaml.toRawUTF8(), yaml.getNumBytesAsUTF8()));

    // ---- the zip: the source's files minus what was replaced, then the new ones (the last of a name wins)
    std::map<juce::String, size_t> last;
    for (size_t i = 0; i < files.size(); ++i) last[files[i].first] = i;
    juce::ZipFile::Builder zip;
    for (size_t i = 0; i < files.size(); ++i)
    {
        const auto& [name, data] = files[i];
        if (last[name] != i) continue;
        if (i < fromSource && drop.contains (name)) continue;    // old file the editor replaced or removed
        const bool audio = name.endsWithIgnoreCase (".ogg") || name.endsWithIgnoreCase (".wav") || name.endsWithIgnoreCase (".mp3")
                        || name.endsWithIgnoreCase (".flac") || name.endsWithIgnoreCase (".m4a") || name.endsWithIgnoreCase (".png") || name.endsWithIgnoreCase (".jpg");
        zip.addEntry (new juce::MemoryInputStream (data, false), audio ? 0 : 9, name, juce::Time::getCurrentTime());
    }

    juce::File target;
    if (overwrite) target = source;
    else
    {
        library.createDirectory();
        const auto artist = args["artist"].toString().trim();
        auto name = juce::File::createLegalFileName ((artist.isNotEmpty() ? artist + " - " : juce::String()) + title);
        target = library.getChildFile (name + ".feedpak");
        if (target.exists()) target = library.getNonexistentChildFile (name, ".feedpak", false);
    }
    juce::TemporaryFile tmp (target);
    {
        juce::FileOutputStream out (tmp.getFile());
        if (! out.openedOk() || ! zip.writeToStream (out, nullptr)) { error = "No pude escribir " + target.getFullPathName(); return {}; }
    }
    if (! tmp.overwriteTargetFileWithTemporary()) { error = "No pude guardar " + target.getFullPathName(); return {}; }
    return target;
}
}
}
