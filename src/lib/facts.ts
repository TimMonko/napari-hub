import type { Plugin } from "../content.config";

export const TYPE_LABELS: Record<Plugin["plugin_types"][number], string> = {
  widget: "Widget",
  reader: "Reader",
  writer: "Writer",
  sample_data: "Sample data",
  theme: "Theme",
};
