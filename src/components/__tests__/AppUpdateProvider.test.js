import React from 'react';
import { act, create } from 'react-test-renderer';
import { Modal, Platform, Pressable, Text } from 'react-native';
import { AppUpdateProvider, useAppUpdate } from '../AppUpdateProvider';
import * as updates from '../../services/UpdateService';

jest.mock('../../ui/ios/theme', () => ({ useThemeColors: () => ({}) }));
jest.mock('../../ui/adaptive/Adaptive', () => ({ useLayout: () => ({}) }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key) => key }),
}));
jest.mock('../../services/UpdateService', () => ({
  checkForUpdate: jest.fn(),
  resolveApkUrl: jest.fn(),
  downloadAndInstall: jest.fn(),
  installDownloadedApk: jest.fn(),
  openDownload: jest.fn(),
}));

const info = {
  hasUpdate: true,
  latestVersion: 'v2',
  apkUrl: 'apk',
  pageUrl: 'release',
  apkSize: 50,
  apkSha256: 'digest',
  notes: '## Notes',
};
const os = Platform.OS;
let ui, api;
function Home() {
  api = useAppUpdate();
  React.useEffect(api.checkOnLaunch, [api.checkOnLaunch]);
  return null;
}
const mount = async () =>
  act(async () => {
    ui = create(
      <AppUpdateProvider>
        <Home />
      </AppUpdateProvider>
    );
  });
const press = (key) =>
  ui.root
    .findAllByType(Pressable)
    .find((b) => b.findByType(Text).props.children === key)
    .props.onPress();
beforeEach(() => {
  Platform.OS = 'android';
  jest.resetAllMocks();
  updates.checkForUpdate.mockResolvedValue(info);
  updates.resolveApkUrl.mockResolvedValue('apk');
});
afterEach(() => {
  act(() => ui?.unmount());
  Platform.OS = os;
});

test('shows progress before URL resolution and restores one download across tabs', async () => {
  let resolve;
  updates.resolveApkUrl.mockReturnValue(
    new Promise((done) => {
      resolve = done;
    })
  );
  await mount();
  await act(async () => {
    await press('settings.openReleasesPage');
  });
  expect(updates.openDownload).toHaveBeenCalledWith({ pageUrl: 'release' });
  let pending;
  act(() => {
    pending = press('settings.updateNow');
  });
  expect(ui.root.findByType(Modal).props.visible).toBe(true);
  expect(
    ui.root.findByProps({ accessibilityRole: 'progressbar' }).props
      .accessibilityValue.now
  ).toBe(0);
  act(() => {
    press('settings.updateBackground');
  });
  expect(api.background).toBe(true);
  expect(ui.root.findAllByType(Modal)).toHaveLength(0);
  await act(async () => {
    await api.checkManually();
  });
  expect(ui.root.findByType(Modal).props.visible).toBe(true);
  await act(async () => {
    resolve('apk');
    await pending;
  });
  expect(updates.checkForUpdate).toHaveBeenCalledTimes(1);
  expect(updates.downloadAndInstall).toHaveBeenCalledTimes(1);
  expect(updates.downloadAndInstall).toHaveBeenCalledWith(
    'apk',
    expect.any(Function),
    { size: 50, sha256: 'digest' }
  );
});
test('permission failure resurfaces after hiding and retry uses cached file', async () => {
  let fail, progress;
  updates.downloadAndInstall.mockImplementation(
    (url, cb) =>
      new Promise((_, reject) => {
        progress = cb;
        fail = reject;
      })
  );
  await mount();
  let pending;
  await act(async () => {
    pending = press('settings.updateNow');
  });
  act(() => progress(0.52));
  expect(
    ui.root.findByProps({ accessibilityRole: 'progressbar' }).props
      .accessibilityValue.now
  ).toBe(52);
  act(() => ui.root.findByType(Modal).props.onRequestClose());
  await act(async () => {
    fail({ code: 'E_NEED_PERMISSION', apkPath: '/cache/app.apk' });
    await pending;
  });
  await act(async () => {
    await press('settings.retryInstallation');
  });
  expect(updates.installDownloadedApk).toHaveBeenCalledWith('/cache/app.apk');
  expect(updates.downloadAndInstall).toHaveBeenCalledTimes(1);
});
test('no Android upgrade prompt on iOS', async () => {
  Platform.OS = 'ios';
  await mount();
  expect(updates.checkForUpdate).not.toHaveBeenCalled();
  expect(ui.root.findAllByType(Modal)).toHaveLength(0);
});

test('a failed download offers a retry and a browser fallback', async () => {
  updates.downloadAndInstall.mockRejectedValueOnce(new Error('DNS failure'));
  await mount();
  await act(async () => {
    await press('settings.updateNow');
  });
  expect(ui.root.findAllByType(Text).some(
    (node) => node.props.children === 'settings.updateFailedMessage'
  )).toBe(true);
  await act(async () => {
    await press('settings.openReleasesPage');
    await press('common.retry');
  });
  expect(updates.openDownload).toHaveBeenCalledWith({ pageUrl: 'release' });
  expect(updates.downloadAndInstall).toHaveBeenCalledTimes(2);
});
