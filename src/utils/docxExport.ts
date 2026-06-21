import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Footer, PageNumber, PageBreak } from 'docx';

export interface CompilerConfig {
  numberPages?: boolean;
  fontFamily?: string;
  fontSize?: number; // half-points
  lineSpacing?: number; 
  firstLineIndent?: number;
  paragraphSpacing?: number;
  alignment?: any;
  frontMatter?: {
    title?: string;
    subtitle?: string;
    author?: string;
    contact?: string;
  };
}

export async function generateDocxBlob(htmlString: string, title: string, options?: CompilerConfig): Promise<Blob> {
  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlString, 'text/html');
  
  const paragraphs: Paragraph[] = [];
  
  const parseNodeToTextRuns = (node: Node, currentFormat: any = {}): TextRun[] => {
    let runs: TextRun[] = [];
    node.childNodes.forEach(child => {
      if (child.nodeType === Node.TEXT_NODE) {
        if (child.textContent && child.textContent !== '\n') {
          const runOptions: any = {
            text: child.textContent,
            bold: currentFormat.bold,
            italics: currentFormat.italics,
            underline: currentFormat.underline ? {} : undefined,
          };
          if (options?.fontFamily) runOptions.font = options.fontFamily;
          if (options?.fontSize) runOptions.size = options.fontSize;
          runs.push(new TextRun(runOptions));
        }
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        const tag = (child as HTMLElement).tagName.toLowerCase();
        const newFormat = { ...currentFormat };
        if (tag === 'strong' || tag === 'b') newFormat.bold = true;
        if (tag === 'em' || tag === 'i') newFormat.italics = true;
        if (tag === 'u') newFormat.underline = true;
        
        if (tag === 'br') {
          runs.push(new TextRun({ break: 1 }));
        } else {
          runs = runs.concat(parseNodeToTextRuns(child, newFormat));
        }
      }
    });
    return runs;
  };

  const processBlock = (el: HTMLElement) => {
    const tag = el.tagName.toLowerCase();
    
    let heading;
    if (tag === 'h1') heading = HeadingLevel.HEADING_1;
    else if (tag === 'h2') heading = HeadingLevel.HEADING_2;
    else if (tag === 'h3') heading = HeadingLevel.HEADING_3;
    
    // Determine final alignment
    // The node's inline style takes precedence if it's explicitly center, otherwise fallback to options
    let finalAlignment: any = AlignmentType.LEFT;
    
    if (el.style?.textAlign === 'center') {
      finalAlignment = AlignmentType.CENTER;
    } else if (el.style?.textAlign === 'right') {
      finalAlignment = AlignmentType.RIGHT;
    } else if (options?.alignment) {
      if (options.alignment === 'justify') finalAlignment = AlignmentType.JUSTIFIED;
      else if (options.alignment === 'center') finalAlignment = AlignmentType.CENTER;
      else if (options.alignment === 'right') finalAlignment = AlignmentType.RIGHT;
      else finalAlignment = AlignmentType.LEFT;
    } else {
      finalAlignment = AlignmentType.LEFT;
    }

    const runs = parseNodeToTextRuns(el);
    
    // If paragraph is completely empty, it could just be a spacer
    if (runs.length === 0) {
      runs.push(new TextRun({ text: "" }));
    }

    const paraOptions: any = {
      children: runs,
      heading: heading,
      alignment: finalAlignment,
      pageBreakBefore: heading === HeadingLevel.HEADING_1,
      spacing: {
        after: options?.paragraphSpacing ?? 200,
      }
    };

    if (options?.firstLineIndent) {
      paraOptions.indent = { firstLine: options.firstLineIndent };
    }
    if (options?.lineSpacing) {
      paraOptions.spacing.line = options.lineSpacing;
    }

    paragraphs.push(new Paragraph(paraOptions));
  };

  const traverseDOM = (node: Node) => {
    node.childNodes.forEach(child => {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as HTMLElement;
        const tag = el.tagName.toLowerCase();
        if (tag === 'div' || tag === 'body' || tag === 'html' || tag === 'article' || tag === 'section') {
          traverseDOM(el);
        } else if (['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li'].includes(tag)) {
          processBlock(el);
        } else if (['strong', 'em', 'b', 'i', 'u', 'span'].includes(tag)) {
          processBlock(el);
        }
      } else if (child.nodeType === Node.TEXT_NODE) {
        if (child.textContent && child.textContent.trim() !== '') {
          const p = document.createElement('p');
          p.textContent = child.textContent;
          processBlock(p);
        }
      }
    });
  };

  traverseDOM(doc.body);

  // Front Matter
  const finalParagraphs: Paragraph[] = [];
  if (options?.frontMatter && (options.frontMatter.title || options.frontMatter.author)) {
    if (options.frontMatter.contact) {
      const contactLines = options.frontMatter.contact.split('\n');
      contactLines.forEach(line => {
        const runOpts: any = { text: line };
        if (options.fontFamily) runOpts.font = options.fontFamily;
        if (options.fontSize) runOpts.size = options.fontSize;
        
        finalParagraphs.push(new Paragraph({
          children: [new TextRun(runOpts)],
          alignment: AlignmentType.LEFT,
          spacing: { after: 0, line: 240 }
        }));
      });
      // Spacing after contact
      finalParagraphs.push(new Paragraph({ children: [new TextRun({ text: "" })], spacing: { after: 1200 } }));
    } else {
      finalParagraphs.push(new Paragraph({ children: [new TextRun({ text: "" })], spacing: { after: 2400 } }));
    }

    if (options.frontMatter.title) {
      const runOpts: any = { text: options.frontMatter.title, bold: true, size: 48 };
      if (options.fontFamily) runOpts.font = options.fontFamily;
      finalParagraphs.push(new Paragraph({
        children: [new TextRun(runOpts)],
        alignment: AlignmentType.CENTER,
        spacing: { after: 400 }
      }));
    }

    if (options.frontMatter.subtitle) {
      const runOpts: any = { text: options.frontMatter.subtitle, size: 36 };
      if (options.fontFamily) runOpts.font = options.fontFamily;
      finalParagraphs.push(new Paragraph({
        children: [new TextRun(runOpts)],
        alignment: AlignmentType.CENTER,
        spacing: { after: 400 }
      }));
    }

    if (options.frontMatter.author) {
      const runOpts: any = { text: `por ${options.frontMatter.author}` };
      if (options.fontFamily) runOpts.font = options.fontFamily;
      if (options.fontSize) runOpts.size = options.fontSize;
      finalParagraphs.push(new Paragraph({
        children: [new TextRun(runOpts)],
        alignment: AlignmentType.CENTER,
        spacing: { after: 400 }
      }));
    }

    // Page break after front matter
    finalParagraphs.push(new Paragraph({
      children: [new PageBreak()],
    }));
  }

  finalParagraphs.push(...paragraphs);

  const docx = new Document({
    creator: 'StoryForge',
    title: title,
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1440,
              right: 1440,
              bottom: 1440,
              left: 1440
            }
          }
        },
        footers: options?.numberPages ? {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    children: [PageNumber.CURRENT],
                  }),
                ],
              }),
            ],
          }),
        } : undefined,
        children: finalParagraphs,
      }
    ]
  });

  return await Packer.toBlob(docx);
}
