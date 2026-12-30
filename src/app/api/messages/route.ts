import { NextResponse } from "next/server";
import content from "@/content/stories.json";

interface Story {
  id: string;
  text: string;
  language: "en" | "it";
}

export async function GET() {
  const stories: Story[] = content.stories.flatMap(({ it, en }, index) => [
    { id: `it-${index + 1}`, text: it, language: "it" },
    { id: `en-${index + 1}`, text: en, language: "en" },
  ]);

  return NextResponse.json({
    messages: stories,
    total: stories.length,
  });
}
