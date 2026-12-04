import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FileText, X } from 'lucide-react';
import { Attachment, AttachmentMedia, AttachmentContent, AttachmentTitle, AttachmentDescription, AttachmentActions, AttachmentAction } from './components/ui/attachment';
function Demo() {
  const [visible, setVisible] = useState(true);
  return <div className="attachment-demo">{visible ? <Attachment><AttachmentMedia><FileText /></AttachmentMedia><AttachmentContent><AttachmentTitle>Document.pdf</AttachmentTitle><AttachmentDescription>2.4 MB</AttachmentDescription></AttachmentContent><AttachmentActions><AttachmentAction aria-label="Удалить вложение" onClick={() => setVisible(false)}><X /></AttachmentAction></AttachmentActions></Attachment> : <button className="attachment-reset" onClick={() => setVisible(true)}>Показать вложение</button>}</div>;
}
createRoot(document.getElementById('attachment-demo')!).render(<Demo />);
