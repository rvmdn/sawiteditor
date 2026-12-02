export type SawitBuiltInCommand =
  | 'bold'
  | 'italic'
  | 'underline'
  | 'strike'
  | 'subscript'
  | 'superscript'
  | 'foreColor'
  | 'hiliteColor'
  | 'fontSize'
  | 'heading'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'h4'
  | 'p'
  | 'blockquote'
  | 'codeBlock'
  | 'ul'
  | 'ol'
  | 'indent'
  | 'outdent'
  | 'alignLeft'
  | 'alignCenter'
  | 'alignRight'
  | 'alignJustify'
  | 'link'
  | 'unlink'
  | 'image'
  | 'table'
  | 'hr'
  | 'removeFormat'
  | 'undo'
  | 'redo'
  | 'findReplace'
  | 'source'
  | 'fullscreen'
  | 'clear';

export type SawitToolbarToken = SawitBuiltInCommand | '|' | (string & {});

export interface SawitCustomButton {
  id: string;
  label: string;
  tooltip?: string;
  iconSvg?: string;
  text?: string;
  exec: (ctx: SawitCommandContext) => void;
  isActive?: (ctx: SawitCommandContext) => boolean;
}

export interface SawitEditorPlugin {
  name: string;
  buttons?: SawitCustomButton[];
  onInit?: (ctx: SawitCommandContext) => void;
  onDestroy?: () => void;
}

export interface SawitCommandContext {
  editorEl: HTMLElement;
  getHtml: () => string;
  setHtml: (html: string, recordHistory?: boolean) => void;
  insertHtml: (html: string) => void;
  focus: () => void;
  saveSelection: () => void;
  restoreSelection: () => void;
  recordHistory: () => void;
}

export interface SawitImageOptions {
  maxWidth?: number;
  quality?: number;
  minResizeWidth?: number;
}

export interface SawitEditorOptions {
  placeholder?: string;
  minHeight?: number;
  maxHeight?: number;
  readonly?: boolean;
  showStatusBar?: boolean;
  sanitizePaste?: boolean;
  allowResizeY?: boolean;
  image?: SawitImageOptions;
  toolbar?: SawitToolbarToken[];
  customButtons?: SawitCustomButton[];
  plugins?: SawitEditorPlugin[];
}

export interface SawitSelectionState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  ul: boolean;
  ol: boolean;
  blockquote: boolean;
  link: boolean;
  blockTag: string;
  align: 'left' | 'center' | 'right' | 'justify' | '';
}

export const DEFAULT_SAWIT_TOOLBAR: SawitToolbarToken[] = [
  'undo',
  'redo',
  '|',
  'heading',
  'fontSize',
  'codeBlock',
  '|',
  'bold',
  'italic',
  'underline',
  'strike',
  'subscript',
  'superscript',
  'foreColor',
  'hiliteColor',
  'removeFormat',
  '|',
  'ul',
  'ol',
  'indent',
  'outdent',
  '|',
  'alignLeft',
  'alignCenter',
  'alignRight',
  'alignJustify',
  '|',
  'link',
  'unlink',
  'image',
  'table',
  'hr',
  '|',
  'findReplace',
  'source',
  'fullscreen',
];
