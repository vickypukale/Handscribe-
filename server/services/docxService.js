const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  PageNumber,
  Footer,
  Header
} = require('docx');
const fs = require('fs');

async function generateDocx(pages, outputPath, title = 'HandScribe Document') {
  const docChildren = [];

  // Title paragraph
  docChildren.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: title,
          bold: true,
          size: 36,
          font: 'Georgia'
        })
      ],
      spacing: { after: 400 }
    })
  );

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];

    // Page header
    if (pages.length > 1) {
      docChildren.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          children: [
            new TextRun({
              text: `Page ${page.pageNumber}`,
              bold: true,
              size: 28,
              font: 'Georgia',
              color: '4A6FA5'
            })
          ],
          spacing: { before: 400, after: 200 }
        })
      );
    }

    // Split text into paragraphs by double newlines, then lines by single newlines
    const rawParagraphs = page.finalText.split(/\n\n+/);

    for (const para of rawParagraphs) {
      const lines = para.split('\n');
      
      for (const line of lines) {
        const trimmed = line.trimEnd();
        docChildren.push(
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            children: [
              new TextRun({
                text: trimmed,
                size: 24,
                font: 'Times New Roman'
              })
            ],
            spacing: { after: 120 }
          })
        );
      }

      // Extra space between paragraphs
      docChildren.push(
        new Paragraph({
          children: [new TextRun({ text: '' })],
          spacing: { after: 80 }
        })
      );
    }

    // Page divider (except last)
    if (i < pages.length - 1) {
      docChildren.push(
        new Paragraph({
          children: [new TextRun({ text: '' })],
          border: {
            bottom: {
              style: 'single',
              size: 6,
              color: 'CCCCCC',
              space: 1
            }
          },
          spacing: { before: 300, after: 300 }
        })
      );
    }
  }

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: 'Times New Roman', size: 24 }
        }
      },
      paragraphStyles: [
        {
          id: 'Heading1',
          name: 'Heading 1',
          basedOn: 'Normal',
          next: 'Normal',
          quickFormat: true,
          run: { size: 36, bold: true, font: 'Georgia', color: '1A1A2E' },
          paragraph: { spacing: { before: 240, after: 240 }, outlineLevel: 0 }
        },
        {
          id: 'Heading2',
          name: 'Heading 2',
          basedOn: 'Normal',
          next: 'Normal',
          quickFormat: true,
          run: { size: 28, bold: true, font: 'Georgia', color: '4A6FA5' },
          paragraph: { spacing: { before: 180, after: 180 }, outlineLevel: 1 }
        }
      ]
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 12240, height: 15840 },
            margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 }
          }
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: title,
                    size: 18,
                    color: '999999',
                    font: 'Georgia',
                    italics: true
                  })
                ]
              })
            ]
          })
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    children: ['Page ', PageNumber.CURRENT, ' of ', PageNumber.TOTAL_PAGES],
                    size: 18,
                    color: '999999'
                  })
                ]
              })
            ]
          })
        },
        children: docChildren
      }
    ]
  });

  const buffer = await Packer.toBuffer(doc);
  fs.writeFileSync(outputPath, buffer);
  console.log(`✅ DOCX generated: ${outputPath}`);
}

module.exports = { generateDocx };
