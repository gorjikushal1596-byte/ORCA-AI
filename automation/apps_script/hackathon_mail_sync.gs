/**
 * ORCA AI — CodeSpark India 2027 (KBN College)
 * Gmail -> Google Drive Auto-Ingestion Script (Phase 2)
 * Trigger: Time-driven, every 15 minutes.
 */

const CONFIG = {
  ROOT_FOLDER_NAME: 'Hackathons',
  PROJECT_FOLDER_NAME: '2026-12_CodeSpark_India_2027_ORCA_AI',
  EMAILS_SUBFOLDER: '01_Emails_And_Updates',
  ATTACHMENTS_SUBFOLDER: '02_Requirements_And_PS',
  DEADLINE_LOG_FILE: 'DEADLINE_CANDIDATES_LOG.md',
  ALLOWED_EXTENSIONS: ['pdf', 'docx', 'pptx', 'md', 'zip'],
  GMAIL_QUERY: '("CodeSpark India 2027" OR "KBN College" OR "Hyperparameter Hunters") -in:spam -in:trash -category:promotions',
  MAX_THREADS: 25,
};

function syncHackathonEmails() {
  const props = PropertiesService.getScriptProperties();
  const seenIds = JSON.parse(props.getProperty('SEEN_MESSAGE_IDS') || '[]');
  const seenSet = new Set(seenIds);

  const projectFolder = getOrCreateFolder_(getOrCreateFolder_(DriveApp.getRootFolder(), CONFIG.ROOT_FOLDER_NAME), CONFIG.PROJECT_FOLDER_NAME);
  const emailsFolder = getOrCreateFolder_(projectFolder, CONFIG.EMAILS_SUBFOLDER);
  const attachFolder = getOrCreateFolder_(projectFolder, CONFIG.ATTACHMENTS_SUBFOLDER);

  const threads = GmailApp.search(CONFIG.GMAIL_QUERY, 0, CONFIG.MAX_THREADS);
  const deadlineLines = [];

  for (const thread of threads) {
    for (const msg of thread.getMessages()) {
      const id = msg.getId();
      if (seenSet.has(id)) continue;

      const dateStr = Utilities.formatDate(msg.getDate(), 'Asia/Kolkata', 'yyyy-MM-dd_HH-mm');
      const safeSubject = msg.getSubject().replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 60).trim() || 'email';
      const body = msg.getPlainBody() || '';

      const md = [
        `# ${msg.getSubject()}`,
        `- **From:** ${msg.getFrom()}`,
        `- **Date (IST):** ${Utilities.formatDate(msg.getDate(), 'Asia/Kolkata', 'yyyy-MM-dd HH:mm:ss')}`,
        `- **Message ID:** ${id}`,
        '',
        '## Body',
        body.slice(0, 15000),
      ].join('\n');

      emailsFolder.createFile(`${dateStr}_${safeSubject}.md`, md, MimeType.PLAIN_TEXT);

      for (const att of msg.getAttachments()) {
        const name = att.getName();
        const ext = (name.split('.').pop() || '').toLowerCase();
        if (CONFIG.ALLOWED_EXTENSIONS.includes(ext)) {
          attachFolder.createFile(att.copyBlob()).setName(`${dateStr}_${name}`);
        }
      }

      const deadlineMatches = body.match(/.*(deadline|due|submit|submission|jan|dec|2026|2027).*/gi);
      if (deadlineMatches && deadlineMatches.length > 0) {
        deadlineLines.push(`- **${dateStr}** — ${msg.getSubject()}: ${deadlineMatches.slice(0, 3).map(s => s.trim()).join(' | ')}`);
      }

      seenSet.add(id);
    }
  }

  if (deadlineLines.length > 0) {
    appendToFile_(emailsFolder, CONFIG.DEADLINE_LOG_FILE, deadlineLines.join('\n') + '\n');
  }

  props.setProperty('SEEN_MESSAGE_IDS', JSON.stringify(Array.from(seenSet).slice(-500)));
}

function getOrCreateFolder_(parent, name) {
  const iter = parent.getFoldersByName(name);
  return iter.hasNext() ? iter.next() : parent.createFolder(name);
}

function appendToFile_(folder, filename, text) {
  const iter = folder.getFilesByName(filename);
  if (iter.hasNext()) {
    const file = iter.next();
    file.setContent(file.getBlob().getDataAsString() + text);
  } else {
    folder.createFile(filename, `# Deadline Candidates Log\n\n${text}`, MimeType.PLAIN_TEXT);
  }
}
