"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export default function Home() {
  const [isLoading, setIsLoading] = useState(false);
  const [ytLink, setYtLink] = useState("");
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    const formData = new FormData();
    formData.append("file", file);

    setIsLoading(true);
    try {
      const res = await fetch("http://localhost:8080/api/analyze", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) throw new Error("Upload failed");
      const data = await res.json();
      router.push(`/tab/${data.id}`);
    } catch (error) {
      console.error(error);
      alert("Analysis failed. See console for details.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleYtSubmit = async () => {
    if (!ytLink) return;
    setIsLoading(true);
    // Stub for YT link processing. The MVP Go backend handles form data file upload reliably.
    alert("YouTube link analysis is coming soon! For now, please upload a file.");
    setIsLoading(false);
  };

  return (
    <div className="flex flex-col min-h-[100dvh] bg-neutral-950 text-neutral-50">
      <header className="px-4 lg:px-6 h-16 flex items-center border-b border-neutral-800">
        <div className="flex items-center justify-center gap-2">
          {/* Logo Placeholder */}
          <div className="w-8 h-8 bg-neutral-100 rounded-md flex items-center justify-center">
            <span className="text-neutral-950 font-bold text-lg">T</span>
          </div>
          <span className="font-bold text-xl tracking-tight">TabAI</span>
        </div>
        <nav className="ml-auto flex gap-4 sm:gap-6">
          <Button variant="ghost" size="sm">
            My Tabs
          </Button>
        </nav>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-4 text-center">
        <h1 className="text-4xl md:text-6xl font-extrabold tracking-tighter mb-4 bg-gradient-to-r from-neutral-100 to-neutral-500 bg-clip-text text-transparent">
          Audio to Guitar Tab in Seconds
        </h1>
        <p className="text-lg md:text-xl text-neutral-400 max-w-[600px] mb-8">
          Upload an audio file or paste a YouTube link. Our AI analyzes the music and generates an editable, exportable guitar tablature instantly.
        </p>

        <div className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-xl p-6 shadow-2xl relative overflow-hidden">
          {isLoading && (
            <div className="absolute inset-0 bg-neutral-900/80 backdrop-blur-sm z-10 flex flex-col items-center justify-center">
              <div className="w-8 h-8 border-4 border-neutral-600 border-t-neutral-100 rounded-full animate-spin mb-4"></div>
              <p className="text-neutral-200 font-medium">Analyzing audio...</p>
              <p className="text-neutral-400 text-sm">This might take a few seconds.</p>
            </div>
          )}

          <div className="flex flex-col gap-4">
            <input
              type="file"
              accept=".mp3,.wav,audio/*"
              className="hidden"
              ref={fileInputRef}
              onChange={handleFileUpload}
            />
            <Button size="lg" className="w-full font-semibold" onClick={() => fileInputRef.current?.click()}>
              Upload Audio File (MP3/WAV)
            </Button>
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-neutral-800" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-neutral-900 px-2 text-neutral-500">Or</span>
              </div>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={ytLink}
                onChange={(e) => setYtLink(e.target.value)}
                placeholder="Paste YouTube Link..."
                className="flex-1 bg-neutral-800 border-neutral-700 text-sm rounded-md px-3 py-2 outline-none focus:ring-1 focus:ring-neutral-500 transition-all text-white placeholder:text-neutral-500"
              />
              <Button variant="secondary" onClick={handleYtSubmit}>Analyze</Button>
            </div>
          </div>
        </div>
      </main>

      <footer className="py-6 w-full shrink-0 items-center px-4 md:px-6 border-t border-neutral-800 flex flex-col sm:flex-row gap-2">
        <p className="text-xs text-neutral-500">
          © 2026 TabAI. MVP Version.
        </p>
      </footer>
    </div>
  );
}
