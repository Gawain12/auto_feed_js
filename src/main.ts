import { SiteManager } from './core/SiteManager';
import { mountUI } from './ui/mount';
import { LegacySettingsImportService } from './services/LegacySettingsImportService';
import './common/jquery';
import $ from 'jquery';
import pkg from '../package.json';

// Ensure jQuery is available globally if needed by some legacy logic or UI
(window as any).$ = (window as any).jQuery = $;

(async function () {
    console.log(`[Auto-Feed] v${pkg.version} initializing...`);

    mountUI();
    LegacySettingsImportService.tryInject();

    const manager = new SiteManager();
    await manager.run();
})();
