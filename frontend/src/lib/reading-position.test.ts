import * as React from 'react';
import { jsx } from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { createReadingMenu } from './reading-position.js';

test('renders collapsed actions menu without redundant TXT confirmation dialog', () => {
  const ReadingMenu = createReadingMenu(React, jsx, {});
  const markup = renderToStaticMarkup(jsx(ReadingMenu, {
    exportOptions: {includeMetadata: true, includeTimestamps: true},
  }));

  expect(markup).toContain('aria-expanded="false"');
  expect(markup).not.toContain('reading-export-panel');
  expect(markup).not.toContain('text-export-dialog');
});
