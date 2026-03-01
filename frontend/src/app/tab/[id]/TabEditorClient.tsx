"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

interface TabNote {
    string: number;
    fret: number;
    start_time: number;
    duration: number;
}

interface TabData {
    notes: TabNote[];
    bpm: number;
    tuning: string[];
}

interface TabRecord {
    id: number;
    title: string;
    sourceType: string;
    contentJson: string;
}

export default function TabEditorClient({ tabId }: { tabId: string }) {
    const [record, setRecord] = useState<TabRecord | null>(null);
    const [data, setData] = useState<TabData | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isPlaying, setIsPlaying] = useState(false);

    useEffect(() => {
        fetch(`http://localhost:8080/api/tab/${tabId}`)
            .then((res) => res.json())
            .then((dbData: TabRecord) => {
                setRecord(dbData);
                if (dbData.contentJson) {
                    setData(JSON.parse(dbData.contentJson));
                }
            })
            .catch((err) => console.error(err))
            .finally(() => setIsLoading(false));
    }, [tabId]);

    const handleNoteChange = (index: number, newFret: number) => {
        if (!data) return;
        const newData = { ...data };
        newData.notes[index].fret = newFret;
        setData(newData);
    };

    const saveTab = async () => {
        if (!data || !record) return;
        setIsSaving(true);
        try {
            await fetch(`http://localhost:8080/api/tab/${tabId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ contentJson: JSON.stringify(data) }),
            });
            alert("Saved successfully!");
        } catch (e) {
            console.error(e);
            alert("Failed to save.");
        } finally {
            setIsSaving(false);
        }
    };

    const exportTab = async () => {
        if (!data) return;
        const res = await fetch(`http://localhost:8080/api/export`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contentJson: JSON.stringify(data) }),
        });

        if (res.ok) {
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `${record?.title || "tab"}.json`;
            a.click();
        }
    };

    if (isLoading) {
        return <div className="p-12 text-center text-neutral-400">Loading tablature...</div>;
    }

    if (!data) {
        return <div className="p-12 text-center text-red-500">Failed to load tablature.</div>;
    }

    // Sort notes by time for visualization
    const sortedNotes = [...data.notes].sort((a, b) => a.start_time - b.start_time);

    return (
        <div className="flex flex-col h-full gap-6">
            <div className="flex justify-between items-center bg-neutral-900 p-4 rounded-xl border border-neutral-800">
                <div>
                    <h2 className="text-xl font-bold">{record?.title || "Unknown Track"}</h2>
                    <p className="text-sm text-neutral-500">BPM: {data.bpm}</p>
                </div>
                <div className="flex gap-2">
                    <Button variant="secondary" onClick={() => setIsPlaying(!isPlaying)}>
                        {isPlaying ? "Pause" : "Play"}
                    </Button>
                    <Button variant="secondary" onClick={saveTab} disabled={isSaving}>
                        {isSaving ? "Saving..." : "Save"}
                    </Button>
                    <Button onClick={exportTab}>Export JSON</Button>
                </div>
            </div>

            <div className="flex-1 bg-neutral-900 border border-neutral-800 rounded-xl overflow-x-auto p-6 relative">
                <div className="min-w-max flex flex-col gap-2">
                    {/* Render 6 strings (1 = highest, 6 = lowest) */}
                    {[1, 2, 3, 4, 5, 6].map((stringNum) => (
                        <div key={stringNum} className="flex items-center h-8 relative">
                            {/* String label */}
                            <div className="w-8 shrink-0 text-neutral-500 font-mono text-xs">
                                {data.tuning[6 - stringNum] || `Str ${stringNum}`}
                            </div>

                            {/* String line */}
                            <div className="absolute left-8 right-0 h-[1px] bg-neutral-700 top-1/2 -mt-[0.5px]"></div>

                            {/* Notes on this string */}
                            <div className="relative flex-1 ml-4 h-full">
                                {sortedNotes.map((note, i) => {
                                    if (note.string !== stringNum) return null;

                                    // Simple proportional mapping for MVP (1 second = 200px)
                                    const leftPos = note.start_time * 200;

                                    return (
                                        <input
                                            key={i}
                                            type="number"
                                            value={note.fret}
                                            onChange={(e) => handleNoteChange(data.notes.findIndex(n => n === note), parseInt(e.target.value) || 0)}
                                            className="absolute top-1/2 -mt-3 w-6 h-6 bg-neutral-950 border border-neutral-600 rounded text-center text-xs text-white z-10 p-0 hide-arrows outline-none focus:border-neutral-300 focus:bg-neutral-800"
                                            style={{ left: `${leftPos}px` }}
                                        />
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
            <style dangerouslySetInnerHTML={{
                __html: `
        .hide-arrows::-webkit-outer-spin-button,
        .hide-arrows::-webkit-inner-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        .hide-arrows {
          -moz-appearance: textfield;
        }
      `}} />
        </div>
    );
}
