import { Metadata } from "next";
import TabEditorClient from "./TabEditorClient";

export const metadata: Metadata = {
    title: "TabAI - Editor",
};

export default async function TabPage({ params }: { params: Promise<{ id: string }> }) {
    const p = await params;

    return (
        <div className="flex flex-col min-h-[100dvh] bg-neutral-950 text-neutral-50">
            <header className="px-4 lg:px-6 h-14 flex items-center border-b border-neutral-800 shrink-0">
                <div className="flex items-center gap-2">
                    <div className="w-6 h-6 bg-neutral-100 rounded-md flex items-center justify-center">
                        <span className="text-neutral-950 font-bold text-xs">T</span>
                    </div>
                    <span className="font-bold text-sm tracking-tight text-neutral-400">TabAI Editor</span>
                </div>
                <div className="ml-auto text-xs text-neutral-500">Tab ID: {p.id}</div>
            </header>

            <main className="flex-1 flex flex-col p-4 md:p-6 overflow-hidden">
                <TabEditorClient tabId={p.id} />
            </main>
        </div>
    );
}
