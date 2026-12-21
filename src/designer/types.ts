/**
 * Types for the Custom Component Designer (WP-3).
 * Extends the existing template widget system with visual editing capabilities.
 */

/** Describes an available API endpoint that can be used as a data source */
export interface DataSourceDescriptor {
  /** Unique identifier matching mockClient route key (e.g., 'GET /api/v2/status/system') */
  id: string;
  /** Human-readable label */
  label: string;
  /** Category for grouping in the picker */
  category: string;
  /** Description of what this endpoint returns */
  description: string;
  /** The API endpoint path (e.g., '/api/v2/status/system') */
  endpoint: string;
  /** HTTP method */
  method: string;
  /** Sample response shape for field discovery */
  sampleResponse?: Record<string, unknown>;
}

/** Maps a template variable name to a JSON path in the data source response */
export interface VariableBinding {
  /** Variable name used in template (e.g., 'cpuUsage' for {{cpuUsage}}) */
  variableName: string;
  /** JSON path to extract from response (e.g., '$.data.cpu.usage' or 'data.cpu.usage') */
  jsonPath: string;
  /** Which data source this binding pulls from */
  dataSourceId: string;
  /** Optional fallback value if path resolves to undefined */
  fallback?: string;
}

/** Metadata about how a template was designed */
export interface DesignerMeta {
  /** Schema version for forward compatibility */
  version: number;
  /** Data sources referenced by this template */
  dataSources: string[];
  /** CSS custom properties defined for this template */
  cssVariables: Record<string, string>;
  /** Timestamp of last edit */
  lastEdited?: string;
}

/** Complete custom panel template produced by the designer */
export interface CustomPanelTemplate {
  /** Unique identifier */
  id: string;
  /** Display title */
  title: string;
  /** Optional description */
  description?: string;
  /** HTML template content */
  html: string;
  /** CSS styles */
  css: string;
  /** Variable bindings mapping template vars to data source fields */
  bindings: Record<string, string>;
  /** Detailed binding objects for editor state */
  bindingDetails: VariableBinding[];
  /** Designer metadata */
  designerMeta: DesignerMeta;
  /** Refresh interval in seconds */
  refreshInterval: number;
  /** Accent color */
  accentColor?: string;
}

/** Props for the main ComponentDesigner component */
export interface ComponentDesignerProps {
  /** Initial template to load for editing (undefined = new template) */
  initialTemplate?: CustomPanelTemplate;
  /** Called when user saves the template */
  onSave: (template: CustomPanelTemplate) => void;
  /** Called when user cancels editing */
  onCancel: () => void;
}

/** Props for the TemplatePreview component */
export interface TemplatePreviewProps {
  /** HTML template content */
  html: string;
  /** CSS styles */
  css: string;
  /** Resolved variable values from bindings */
  resolvedData: Record<string, unknown>;
  /** Whether preview is loading/updating */
  isLoading?: boolean;
}

/** Props for the DataSourcePicker component */
export interface DataSourcePickerProps {
  /** Currently selected data source ID */
  selectedId: string | null;
  /** Called when selection changes */
  onSelect: (descriptor: DataSourceDescriptor) => void;
}

/** Props for the VariableBindingEditor component */
export interface VariableBindingEditorProps {
  /** Current bindings */
  bindings: VariableBinding[];
  /** Available data sources */
  dataSources: DataSourceDescriptor[];
  /** Called when bindings change */
  onChange: (bindings: VariableBinding[]) => void;
}

/** Props for the CssPropertyEditor component */
export interface CssPropertyEditorProps {
  /** Current raw CSS */
  css: string;
  /** Called when CSS changes (from either structured editor or raw textarea) */
  onChange: (css: string) => void;
}

/** Props for the TemplateGallery component */
export interface TemplateGalleryProps {
  /** Called when user wants to load a template */
  onLoad: (template: CustomPanelTemplate) => void;
  /** Called when user wants to duplicate a template */
  onDuplicate: (template: CustomPanelTemplate) => void;
  /** Called when user wants to delete a template */
  onDelete: (id: string) => void;
  /** Called with a validated template read from a file; the host decides how to present it for review */
  onImport?: (template: CustomPanelTemplate) => void;
}