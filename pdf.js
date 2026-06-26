const PDFDocument = require('pdfkit');
const path = require('path');
const fs = require('fs');

const NAVY = '#1c2f4a';
const GOLD = '#b08d3f';
const CREAM = '#f7f1e3';

function drawStars(doc, x, y, rating) {
  const filled = Math.max(0, Math.min(5, rating || 0));
  let cursorX = x;
  for (let i = 0; i < 5; i++) {
    doc
      .fontSize(16)
      .fillColor(i < filled ? GOLD : '#cccccc')
      .text('★', cursorX, y, { lineBreak: false });
    cursorX += 18;
  }
}

function sectionTitle(doc, text, x, y) {
  doc.fontSize(13).fillColor(NAVY).font('Helvetica-Bold').text(text, x, y);
  return y + 18;
}

function generateFichaPdf(ficha, temasCatalog) {
  const doc = new PDFDocument({ size: 'A4', margin: 50 });

  // Cabeçalho
  doc.rect(0, 0, doc.page.width, 90).fill(NAVY);
  doc
    .fillColor(CREAM)
    .font('Helvetica-Bold')
    .fontSize(22)
    .text('FICHA DE LEITURA', 50, 30, { align: 'left' });
  doc
    .fontSize(11)
    .font('Helvetica')
    .fillColor('#d8cfaf')
    .text(ficha.nome_ficha || '', 50, 58);

  doc.fillColor('#000');
  let leftX = 50;
  let rightX = 230;
  let topY = 120;

  // Capa
  const coverBoxW = 150;
  const coverBoxH = 210;
  doc.rect(leftX, topY, coverBoxW, coverBoxH).strokeColor(NAVY).lineWidth(1.5).stroke();

  if (ficha.capa_path) {
    const filePath = path.join(__dirname, ficha.capa_path);
    if (fs.existsSync(filePath)) {
      try {
        doc.image(filePath, leftX + 5, topY + 5, {
          fit: [coverBoxW - 10, coverBoxH - 10],
          align: 'center',
          valign: 'center',
        });
      } catch (e) {
        // imagem inválida, ignora
      }
    }
  } else {
    doc
      .fontSize(9)
      .fillColor('#999')
      .text('Sem capa', leftX, topY + coverBoxH / 2 - 5, { width: coverBoxW, align: 'center' });
  }

  drawStars(doc, leftX, topY + coverBoxH + 12, ficha.avaliacao);

  doc.fillColor('#000').fontSize(10).font('Helvetica');
  let infoY = topY + coverBoxH + 40;
  doc.font('Helvetica-Bold').text('Páginas:', leftX, infoY, { continued: true });
  doc.font('Helvetica').text(' ' + (ficha.numero_paginas || '-'));
  infoY += 16;
  doc.font('Helvetica-Bold').text('Tipo:', leftX, infoY, { continued: true });
  doc.font('Helvetica').text(' ' + (ficha.tipo === 'fisico' ? 'Físico' : ficha.tipo === 'digital' ? 'Digital' : '-'));
  infoY += 16;
  doc.font('Helvetica-Bold').text('Início:', leftX, infoY, { continued: true });
  doc.font('Helvetica').text(' ' + (ficha.inicio_leitura || '-'));
  infoY += 16;
  doc.font('Helvetica-Bold').text('Término:', leftX, infoY, { continued: true });
  doc.font('Helvetica').text(' ' + (ficha.termino_leitura || '-'));

  // Coluna direita: título/autor/editora
  let ry = topY;
  doc.font('Helvetica-Bold').fontSize(11).fillColor(NAVY).text('Título', rightX, ry);
  ry += 16;
  doc.font('Helvetica').fontSize(11).fillColor('#000').text(ficha.titulo || '-', rightX, ry, { width: 320 });
  ry += 32;

  doc.font('Helvetica-Bold').fontSize(11).fillColor(NAVY).text('Autor', rightX, ry);
  ry += 16;
  doc.font('Helvetica').fontSize(11).fillColor('#000').text(ficha.autor || '-', rightX, ry, { width: 320 });
  ry += 32;

  doc.font('Helvetica-Bold').fontSize(11).fillColor(NAVY).text('Editora', rightX, ry);
  ry += 16;
  doc.font('Helvetica').fontSize(11).fillColor('#000').text(ficha.editora || '-', rightX, ry, { width: 320 });
  ry += 32;

  doc.font('Helvetica-Bold').fontSize(11).fillColor(NAVY).text('Temas abordados', rightX, ry);
  ry += 16;
  const selectedTemas = ficha.temasSelecionados || [];
  const temasLabels = temasCatalog
    .filter((t) => selectedTemas.includes(t.key))
    .map((t) => t.label)
    .join(', ') || '-';
  doc.font('Helvetica').fontSize(11).fillColor('#000').text(temasLabels, rightX, ry, { width: 320 });

  // Seções de texto livre
  let y = Math.max(infoY + 30, ry + 50);
  if (y > doc.page.height - 200) {
    doc.addPage();
    y = 60;
  }

  y = sectionTitle(doc, 'Frase favorita', leftX, y);
  doc.font('Helvetica').fontSize(10).fillColor('#000').text(ficha.frase_favorita || '-', leftX, y, { width: 495 });
  y = doc.y + 20;

  if (y > doc.page.height - 150) {
    doc.addPage();
    y = 60;
  }
  y = sectionTitle(doc, 'Personagens', leftX, y);
  doc.font('Helvetica').fontSize(10).fillColor('#000').text(ficha.personagens || '-', leftX, y, { width: 495 });
  y = doc.y + 20;

  if (y > doc.page.height - 150) {
    doc.addPage();
    y = 60;
  }
  y = sectionTitle(doc, 'Críticas', leftX, y);
  doc.font('Helvetica').fontSize(10).fillColor('#000').text(ficha.criticas || '-', leftX, y, { width: 495 });

  return doc;
}

module.exports = { generateFichaPdf };
