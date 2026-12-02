import type { ComponentProps } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.js';
import { initialModels, loadSettings } from './lib/preferences-store.js';
import { formatModelSize } from './lib/formatting.js';
import { MonoDropdown } from './components/widgets.js';
import type { Settings } from './lib/types';

interface OnboardingDropdown {
  update(props: ComponentProps<typeof MonoDropdown>): void;
  unmount(): void;
}

interface OnboardingModel {
  id: string;
  name: string;
  description: string;
  size: string;
  recommended: boolean;
}

declare const desktop: { prepare(): Promise<void> };
declare const startup: { fail(error: unknown): void };
declare const modelLibrary: { prepare(settings: Settings): Promise<void> };
declare function openOnboarding(
  settings: ReturnType<typeof loadSettings>,
  models: OnboardingModel[],
  mountDropdown: (container: Element) => OnboardingDropdown,
): Promise<Settings>;

window.addEventListener('contextmenu', (event) => {
  event.preventDefault();
});

async function start() {
  await desktop.prepare();
  const settings = loadSettings();
  document.documentElement.classList.toggle('light', settings.theme !== 'dark');
  document.documentElement.classList.toggle('dark', settings.theme === 'dark');
  const models = initialModels.map(({ id, name, description, sizeMB, recommended }) => ({
    id, name, description, size: formatModelSize(sizeMB), recommended,
  }));
  const configured = await openOnboarding(settings, models, (container) => {
    const root = createRoot(container);
    return {
      update: (props) => root.render(<MonoDropdown {...props} />),
      unmount: () => root.unmount(),
    };
  });
  await modelLibrary.prepare(configured);
  const container = document.getElementById('root');
  if (!container) throw new Error('缺少桌面应用挂载节点');
  createRoot(container).render(<App />);
}

void start().catch(startup.fail);
