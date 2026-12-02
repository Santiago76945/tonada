import CodeMirror from '@uiw/react-codemirror';
import { StreamLanguage, HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { EditorView } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import { useMemo } from 'react';

/** Tiny ABC tokenizer for syntax colouring. */
const abcLanguage = StreamLanguage.define<{ inHeader: boolean }>({
  name: 'abc',
  startState: () => ({ inHeader: false }),
  token(stream, state) {
    if (stream.sol()) {
      state.inHeader = false;
      if (stream.match(/^%%.*/)) return 'meta';
      if (stream.match(/^%.*/)) return 'comment';
      if (stream.match(/^[A-Za-z]:/)) {
        state.inHeader = true;
        return 'keyword';
      }
    }
    if (state.inHeader) {
      stream.skipToEnd();
      return 'string';
    }
    if (stream.match(/^%.*/)) return 'comment';
    if (stream.match(/^"[^"]*"/)) return 'string';
    if (stream.match(/^(\|\]|\|\||\[\||:\||\|:|::|\||\[\d|\]|\[)/)) return 'punctuation';
    if (stream.match(/^[\^_=]+/)) return 'operator';
    if (stream.match(/^z[\d/]*/)) return 'comment';
    if (stream.match(/^[A-Ga-g][,']*/)) return 'variableName';
    if (stream.match(/^[\d/]+/)) return 'number';
    if (stream.match(/^[-()~.]/)) return 'operator';
    stream.next();
    return null;
  },
});

const highlight = HighlightStyle.define([
  { tag: t.keyword, color: 'var(--cm-keyword)', fontWeight: '700' },
  { tag: t.string, color: 'var(--cm-string)' },
  { tag: t.comment, color: 'var(--cm-comment)', fontStyle: 'italic' },
  { tag: t.meta, color: 'var(--cm-comment)' },
  { tag: t.variableName, color: 'var(--cm-note)', fontWeight: '700' },
  { tag: t.number, color: 'var(--cm-number)' },
  { tag: t.punctuation, color: 'var(--cm-bar)', fontWeight: '700' },
  { tag: t.operator, color: 'var(--cm-op)', fontWeight: '700' },
]);

const theme = EditorView.theme({
  '&': { height: '100%', fontSize: 'var(--editor-font-size)', backgroundColor: 'transparent' },
  '.cm-scroller': { fontFamily: '"JetBrains Mono", ui-monospace, monospace', lineHeight: '1.75' },
  '.cm-content': { padding: '16px 0', caretColor: 'var(--primary)' },
  '.cm-gutters': { backgroundColor: 'transparent', border: 'none', color: 'var(--text-faint)' },
  '.cm-activeLine': { backgroundColor: 'var(--editor-active-line)' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--primary)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': {
    backgroundColor: 'var(--editor-selection) !important',
  },
  '.cm-cursor': { borderLeftColor: 'var(--primary)', borderLeftWidth: '2px' },
});

interface Props {
  value: string;
  onChange(v: string): void;
}

export function CodeEditor({ value, onChange }: Props) {
  const extensions = useMemo(() => [abcLanguage, syntaxHighlighting(highlight), theme, EditorView.lineWrapping], []);
  return (
    <CodeMirror
      value={value}
      onChange={onChange}
      extensions={extensions}
      theme="none"
      height="100%"
      basicSetup={{
        foldGutter: false,
        autocompletion: false,
        highlightActiveLine: true,
        bracketMatching: false,
        closeBrackets: false,
        searchKeymap: true,
      }}
      aria-label="Editor de notación ABC"
    />
  );
}
