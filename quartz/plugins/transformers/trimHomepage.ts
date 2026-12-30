import { Root, Heading, RootContent, List } from "mdast"
import { toString } from "mdast-util-to-string"
import { QuartzTransformerPlugin } from "../types"

interface Options {
  /** H2 headings (exact text) whose sections are dropped from the rendered homepage */
  catalogueHeadings: string[]
}

const defaultOptions: Options = {
  catalogueHeadings: ["Sources", "Entities", "Concepts", "Synthesis"],
}

/**
 * wiki/index.md is the agent-maintained master catalogue (~9k links). Rendering it in full
 * produced a ~1.4 MB homepage. This plugin leaves the source file untouched (agents still
 * read it) but strips the catalogue sections from the published homepage, replacing them
 * with a compact summary of counts.
 */
export const TrimHomepage: QuartzTransformerPlugin<Partial<Options>> = (userOpts) => {
  const opts = { ...defaultOptions, ...userOpts }
  return {
    name: "TrimHomepage",
    markdownPlugins() {
      return [
        () => (tree: Root, file) => {
          if (file.data.slug !== "index") return

          const counts: [string, number][] = []
          const kept: RootContent[] = []
          let current: string | null = null

          for (const node of tree.children) {
            if (node.type === "heading" && (node as Heading).depth <= 2) {
              const text = toString(node).trim()
              current = opts.catalogueHeadings.includes(text) ? text : null
              if (current) {
                counts.push([current, 0])
                continue
              }
            }

            if (current) {
              if (node.type === "list") {
                counts[counts.length - 1][1] += (node as List).children.length
              }
              continue
            }
            kept.push(node)
          }

          if (counts.length === 0) return

          kept.push(
            { type: "heading", depth: 2, children: [{ type: "text", value: "Catalogue" }] },
            {
              type: "paragraph",
              children: [
                {
                  type: "text",
                  value:
                    "Use search (Ctrl/⌘ + K) or the explorer to browse the full knowledge base.",
                },
              ],
            },
            {
              type: "list",
              ordered: false,
              spread: false,
              children: counts.map(([name, n]) => ({
                type: "listItem",
                spread: false,
                children: [
                  {
                    type: "paragraph",
                    children: [{ type: "text", value: `${name}: ${n.toLocaleString("en-GB")}` }],
                  },
                ],
              })),
            },
          )

          tree.children = kept
        },
      ]
    },
  }
}
