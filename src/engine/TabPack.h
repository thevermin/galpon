#pragma once

#include <juce_audio_formats/juce_audio_formats.h>
#include <functional>

namespace galpon
{
/** Writes the songs made in the tab editor as .feedpak packs.

    args: {source (a pack being edited, optional), title, artist, album, year, duration,
           arrangements: [{id, name, type, tuning, capo, json}], timeline: {beats, sections},
           tab (the editor's own document, kept as galpon_tab.json so it reopens exactly),
           backingFile (an audio file for the song, optional), cover (an image file, optional)}

    Where it goes: a pack the editor made before is overwritten; anything else (a song you
    downloaded or converted) is saved as a new pack in `library`, so the original stays as it was.
    Audio: the backing file if there is one, else the stems the source pack had, else a guitar
    rendered from the tab (`render` fills the guide and the click buffers, 48 kHz). */
namespace TabPack
{
    using Render = std::function<void (juce::AudioBuffer<float>& guide, juce::AudioBuffer<float>& click)>;
    juce::File save (const juce::var& args, const juce::File& library, const Render& render, juce::String& error);

    /** Whether a pack was made by the tab editor (it carries galpon_tab.json). */
    bool madeByEditor (const juce::File& pack);
}
}
