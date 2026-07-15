// Windows toast via WinRT from PowerShell 5.1 — no modules to install. Uses the
// well-known PowerShell AppId so no Start-menu registration is needed. Fire-and-
// forget: a broken toast must never block or fail a hook, hence the beep fallback
// and detached spawn.
import { spawn } from 'node:child_process';

const PS_APP_ID =
	'{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe';

const escapeXml = (s) =>
	String(s)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');

export const showToast = (title, body) => {
	if (process.platform !== 'win32') return;
	const script = `
try {
  [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
  $xml = New-Object Windows.Data.Xml.Dom.XmlDocument
  $xml.LoadXml('<toast><visual><binding template="ToastGeneric"><text>${escapeXml(title)}</text><text>${escapeXml(body)}</text></binding></visual></toast>')
  $toast = New-Object Windows.UI.Notifications.ToastNotification $xml
  [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('${PS_APP_ID}').Show($toast)
} catch {
  [console]::beep(880, 300)
}
`;
	const encoded = Buffer.from(script, 'utf16le').toString('base64');
	spawn(
		'powershell.exe',
		['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-EncodedCommand', encoded],
		{ detached: true, stdio: 'ignore' },
	).unref();
};
