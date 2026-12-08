// web/src/Markdown.ts — renders note text as Markdown with Effect UI's own parser.
// Raw HTML and unsafe URLs are not supported by the parser; they fall back to text.
import { Markdown, MarkdownParser, type Html } from "effect/ui/html";

export const markdown = <Msg>(h: Html.H<Msg>, source: string) =>
  Markdown.view(
    h,
    MarkdownParser.parseMarkdownLenient(source, { islands: {} }).document,
  ).class("markdown");
