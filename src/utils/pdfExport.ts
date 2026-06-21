import html2pdf from 'html2pdf.js';

export async function generatePdfBlob(htmlString: string, title: string): Promise<Blob> {
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = htmlString;
  
  // Basic formatting for the print output
  tempDiv.style.fontFamily = 'Georgia, serif';
  tempDiv.style.fontSize = '12pt';
  tempDiv.style.lineHeight = '1.5';
  tempDiv.style.width = '800px';
  tempDiv.style.padding = '40px';
  tempDiv.style.position = 'absolute';
  tempDiv.style.left = '-9999px';
  
  document.body.appendChild(tempDiv);
  
  const opt = {
    margin:       [0.75, 0.75, 0.75, 0.75] as [number, number, number, number],
    filename:     `${title}.pdf`,
    image:        { type: 'jpeg' as const, quality: 0.98 },
    html2canvas:  { scale: 2 },
    jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' as const },
    pagebreak:    { mode: 'css', avoid: 'tr, img' }
  };

  const pdfWorker = html2pdf().set(opt).from(tempDiv);
  
  // Modify the PDF before outputting
  await pdfWorker.toPdf().get('pdf').then((pdf: any) => {
    const totalPages = pdf.internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      // Don't add number on first page (title page)
      if (i > 1) {
        pdf.setPage(i);
        pdf.setFontSize(10);
        pdf.setTextColor(150);
        // Add number at the bottom center
        pdf.text(
          `${i}`,
          pdf.internal.pageSize.getWidth() / 2,
          pdf.internal.pageSize.getHeight() - 0.4,
          { align: 'center' }
        );
      }
    }
  });

  const pdfBlob = await pdfWorker.output('blob');
  
  document.body.removeChild(tempDiv);
  return pdfBlob;
}
