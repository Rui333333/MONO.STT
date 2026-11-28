import { useLayoutEffect, useRef, useState } from 'react';

interface ExportReceipt {
  id: string;
  name: string;
}

declare const desktop: {
  invoke(command: 'open_export_folder', args: { id: string }): Promise<void>;
};

interface Props {
  receipt: ExportReceipt;
  onClose(): void;
}

export function ExportSuccess({ receipt, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');

  useLayoutEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  async function openFolder() {
    setOpening(true);
    setError('');
    try {
      await desktop.invoke('open_export_folder', { id: receipt.id });
      dialog.current?.close();
    } catch (error) {
      setError(String(error));
    } finally {
      setOpening(false);
    }
  }

  return (
    <dialog ref={dialog} className="export-success-dialog" onClose={onClose}
      aria-labelledby="export-success-title" aria-describedby="export-success-file">
      <h2 id="export-success-title">导出成功</h2>
      <p id="export-success-file">{receipt.name}</p>
      {error && <p role="alert">无法打开文件夹。{error}</p>}
      <footer>
        <button type="button" autoFocus onClick={() => dialog.current?.close()}>关闭</button>
        <button type="button" className="export-success-open" disabled={opening} onClick={openFolder}>
          打开文件夹
        </button>
      </footer>
    </dialog>
  );
}
