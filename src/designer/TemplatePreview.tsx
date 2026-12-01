/**
 * Sandboxed iframe renderer for custom panel templates.
 * Injects HTML + scoped CSS + resolved mock data into an isolated iframe.
 * Re-renders on prop changes with 300ms debounce.
 */

import { useEffect, useRef, useState } from 'react';
import { Box, Typography } from '@mui/material';
import type { TemplatePreviewProps } from './types';

/** Resolve {{variableName}} placeholders in HTML with actual values */
function resolveTemplate(html: string, data: Record<string, unknown>): string {
  return html.replace(/\{\{(\w+)\}\}/g, (_, varName) => {
    const value = data[varName];
    if (value === undefined || value === null) return '';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  });
}

export function TemplatePreview({ html, css, resolvedData, isLoading }: TemplatePreviewProps) {
  const [srcDoc, setSrcDoc] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(() => {
      const resolvedHtml = resolveTemplate(html, resolvedData);
      const doc = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 16px; color: #333; }
  ${css}
</style>
</head>
<body>${resolvedHtml}</body>
</html>`;
      setSrcDoc(doc);
    }, 300);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [html, css, resolvedData]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
        Live Preview
      </Typography>
      <Box
        sx={{
          flex: 1,
          minHeight: 250,
          position: 'relative',
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 1,
          bgcolor: 'background.paper',
          overflow: 'hidden',
        }}
      >
        {isLoading && (
          <Box
            sx={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              bgcolor: 'rgba(255,255,255,0.7)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1,
            }}
          >
            <Typography variant="caption" color="text.secondary">Updating...</Typography>
          </Box>
        )}
        <iframe
          srcDoc={srcDoc}
          sandbox="allow-scripts"
          title="Template preview"
          style={{
            width: '100%',
            height: '100%',
            border: 'none',
          }}
        />
      </Box>
    </Box>
  );
}