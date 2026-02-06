import { ask, message } from '@tauri-apps/plugin-dialog';
import { openUrl } from '@tauri-apps/plugin-opener';
import { relaunch } from '@tauri-apps/plugin-process';
import { invoke } from '@tauri-apps/api/core';

/**
 * Checks for application updates manually using the Rust backend (bypasses CSP/CORS).
 * @param manual If true, will show a message if the app is already up to date.
 * @param onProgress Optional callback for compatibility.
 */
export async function checkForUpdates(manual = false, onProgress?: (p: number) => void) {
    try {
        console.log('[UPDATER] Manual check initiated via Rust...');

        // 1. Call Rust backend for update check
        // This bypasses all browser CSP/CORS restrictions
        const result = await invoke<{
            has_update: boolean;
            latest_version: string;
            notes: string;
            url: string;
        }>('check_for_updates_rust');

        console.log('[UPDATER] Rust check result:', result);

        if (result.has_update) {
            console.log(`[UPDATER] New version available: ${result.latest_version}`);

            const updateMsg = `A new version (${result.latest_version}) is available:\n\n${result.notes || 'No release notes provided.'}\n\nWould you like to download and install it now?`;

            const confirmed = await ask(updateMsg, {
                title: 'Update Available',
                kind: 'info',
                okLabel: 'Update Now',
                cancelLabel: 'Later'
            });

            if (confirmed) {
                console.log(`[UPDATER] Triggering download...`);

                if (!result.url) {
                    throw new Error('Could not find download URL in manifest.');
                }

                if (onProgress) onProgress(50);

                // Open link directly
                await openUrl(result.url);

                if (onProgress) onProgress(100);

                await message('The update is being downloaded. Please run the installer once it completes.', {
                    title: 'Downloading',
                    kind: 'info'
                });
            }
        } else {
            console.log('[UPDATER] App is up to date.');
            if (manual) {
                await message('You are already running the latest version of Venscribe.', {
                    title: 'Up to Date',
                    kind: 'info'
                });
            }
        }
    } catch (error) {
        console.error('[UPDATER] Final failure:', error);
        if (manual) {
            await message(`Error checking for updates: ${error instanceof Error ? error.message : String(error)}`, {
                title: 'Update Error',
                kind: 'error'
            });
        }
    }
}

/**
 * Downloads the update zip to the specified path.
 * Invokes Rust command 'v2_download_update'.
 */
export async function downloadUpdateV2(url: string, targetPath: string): Promise<string> {
    return await invoke('v2_download_update', { url, targetPath });
}

/**
 * Extracts the update MSI from the zip.
 * Invokes Rust command 'v2_extract_msi'.
 * Returns the path to the extracted MSI.
 */
export async function extractUpdateV2(zipPath: string): Promise<string> {
    return await invoke('v2_extract_msi', { zipPath });
}

/**
 * Applies the update using the MSI.
 * Invokes Rust command 'v2_apply_update'.
 * This will EXIT the application immediately.
 */
export async function applyUpdateV2(msiPath: string): Promise<void> {
    await invoke('v2_apply_update', { msiPath });
}

/**
 * Relaunches the application.
 */
export async function relaunchApp(): Promise<void> {
    try {
        await relaunch();
    } catch (e) {
        console.error('Failed to relaunch:', e);
        // Fallback or alert?
    }
}
