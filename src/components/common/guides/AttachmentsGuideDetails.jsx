import React from 'react';
import { ListItem, ListItemText } from '@mui/material';

// Shared "Attachments & Evidence" guide items for the STD / STP / STR guides, so the three
// descriptions of how attachments reach the Word document cannot drift apart.
// Renders ListItems only: place it inside the guide's existing attachments <List>.
const ITEMS = (docLabel, placement) => [
  {
    primary: 'As Embedded',
    secondary: `${placement} Supported Office files are embedded in the ${docLabel} as an icon; double-click the icon in Word to open the file.`,
  },
  {
    primary: 'As Link',
    secondary: `Files are not embedded. Each one appears in the ${docLabel} as an icon with a link, and the files are packaged in a ZIP delivered together with the document.`,
  },
  {
    primary: 'Images (PNG, JPG, JPEG, GIF)',
    secondary:
      'Always inserted as pictures and resized to fit the page, in both As Embedded and As Link. Other image formats (for example BMP, SVG, TIFF) are handled like any other file.',
  },
  {
    primary: 'Office files that can be embedded',
    secondary:
      'Word (.doc, .docx, .docm, .dot, .dotx, .dotm), Excel (.xls, .xlsx, .xlsm) and PowerPoint (.ppt, .pptx, .pptm, .pot, .potx).',
  },
  {
    primary: 'All other file types',
    secondary: `PDF, TXT, CSV, XML, ZIP, audio and any other format cannot be embedded, even with As Embedded. They appear in the ${docLabel} as an icon with a link and are added to the ZIP delivered with the document.`,
  },
  {
    primary: 'Include Attachment Content',
    secondary:
      'Applies to Word documents (.docx) only. Instead of an icon, the content of the file is inserted into the document, with its empty leading and trailing paragraphs removed and the page setup of the target document applied. Legacy .doc files are not supported for content insertion. Other file types are not affected by this option.',
  },
  {
    primary: 'Good to know',
    secondary: `When any file is delivered as a link, the output is a ZIP: keep the ${docLabel} and its attachments folder together, or the links will break. Embedded Office files increase the size of the document. Images pasted inside rich-text fields (such as descriptions and steps) must be PNG, JPEG or GIF.`,
  },
];

const AttachmentsGuideDetails = ({ docLabel, placement }) => (
  <>
    {ITEMS(docLabel, placement).map((item) => (
      <ListItem
        key={item.primary}
        sx={{ pl: 6 }}
      >
        <ListItemText
          primary={item.primary}
          secondary={item.secondary}
        />
      </ListItem>
    ))}
  </>
);

export default AttachmentsGuideDetails;
