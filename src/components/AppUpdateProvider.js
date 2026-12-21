import React, {
  createContext,
  useContext,
  useCallback,
  useMemo,
  useState,
  useRef,
} from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useThemeColors } from '../ui/ios/theme';
import { useLayout } from '../ui/adaptive/Adaptive';
import * as updates from '../services/UpdateService';

const Context = createContext(null);
export const useAppUpdate = () => useContext(Context);

const cleanReleaseNotes = (md, maxLen = 800) => {
  if (!md || typeof md !== 'string') return '';
  let s = md.replace(/\r\n/g, '\n');
  s = s
    .replace(/^#{1,6}\s+/gm, '◆ ')
    .replace(/^\s*[-*]\s+/gm, '· ')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, '$1')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^>\s?/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (s.length > maxLen) s = s.slice(0, maxLen).trimEnd() + '…';
  return s;
};

// Keep one download across tab changes. Hiding the dialog never cancels or restarts it.
export function AppUpdateProvider({ children }) {
  const { t } = useTranslation('common');
  const c = useThemeColors();
  const { fold } = useLayout();
  const checked = useRef(false);
  const busy = useRef(false);
  const [task, setTask] = useState(null);
  const [hidden, setHidden] = useState(false);
  const [percent, setPercent] = useState(0);

  const openPage = useCallback(
    async (info) => {
      try {
        await updates.openDownload({
          pageUrl: info?.pageUrl || updates.RELEASES_PAGE,
        });
      } catch (error) {
        Alert.alert(t('common.error'), error.message || String(error));
      }
    },
    [t]
  );

  const check = useCallback(
    async (silent) => {
      if (Platform.OS !== 'android') return;
      if (task) {
        setHidden(false);
        return;
      }
      if (busy.current) return;
      busy.current = true;
      try {
        const info = await updates.checkForUpdate();
        if (info.hasUpdate) {
          setHidden(false);
          setTask({ info, status: 'ready' });
        } else if (!silent)
          Alert.alert(
            t('settings.alreadyLatest'),
            t('settings.currentVersionTip', { version: info.currentVersion })
          );
      } catch (error) {
        if (!silent)
          Alert.alert(
            t('settings.checkUpdateFailed'),
            t('settings.checkUpdateFailedMessage', {
              error: error.message || String(error),
            }),
            [
              { text: t('common.cancel'), style: 'cancel' },
              {
                text: t('settings.openReleasesPage'),
                onPress: () => openPage(),
              },
            ]
          );
      } finally {
        busy.current = false;
      }
    },
    [task, t, openPage]
  );
  const checkOnLaunch = useCallback(() => {
    if (checked.current) return;
    checked.current = true;
    void check(true);
  }, [check]);

  const { info, status, apkPath, error } = task || {};
  const downloading = status === 'downloading';
  const background = downloading && hidden;
  const context = useMemo(
    () => ({ checkOnLaunch, checkManually: () => check(false), background }),
    [checkOnLaunch, check, background]
  );
  const close = () => {
    if (downloading) setHidden(true);
    else setTask(null);
  };
  const start = async () => {
    if (busy.current) return;
    busy.current = true;
    setPercent(0);
    setTask({ info, status: apkPath ? 'installing' : 'downloading' });
    try {
      if (apkPath) await updates.installDownloadedApk(apkPath);
      else {
        const url = await updates.resolveApkUrl(info);
        await updates.downloadAndInstall(
          url,
          (p) => setPercent(p >= 1 ? 100 : Math.min(99, Math.floor(p * 100))),
          { size: info.apkSize, sha256: info.apkSha256 }
        );
      }
      setTask({ info, status: 'done' });
      setHidden(false);
    } catch (e) {
      setTask({
        info,
        status: 'error',
        error: e,
        apkPath: e?.code === 'E_NO_FILE' ? null : e?.apkPath || apkPath,
      });
      setHidden(false);
    } finally {
      busy.current = false;
    }
  };

  const permission = error?.code === 'E_NEED_PERMISSION';
  const titles = {
    ready: 'updateFoundTitle',
    downloading: 'downloadingTitle',
    installing: 'updateDownloaded',
    done: 'updateDownloaded',
    error: permission ? 'installPermTitle' : 'updateFailedTitle',
  };
  const subtitle = {
    ready: t('settings.updateFoundMessage', { version: info?.latestVersion }),
    downloading:
      percent === 100
        ? t('settings.updateVerifying')
        : percent
        ? t('home.updateDownloading', { pct: percent })
        : t('settings.updateConnecting'),
    installing: t('settings.updateConfirmInstall'),
    done: t('settings.updateConfirmInstall'),
    error: permission
      ? t('settings.installPermMessage')
      : t('settings.updateFailedMessage', {
          error: error?.message || String(error),
        }),
  };
  const button = (label, onPress, primary = false) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[
        styles.button,
        { backgroundColor: primary ? c.accent : c.groupedBg },
      ]}
    >
      <Text
        style={{
          color: primary ? '#fff' : c.label,
          fontWeight: '600',
          textAlign: 'center',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
  return (
    <Context.Provider value={context}>
      {children}
      {task && !hidden && (
        <Modal
          transparent
          visible
          animationType="fade"
          onRequestClose={close}
          supportedOrientations={['portrait', 'landscape']}
        >
          <View
            style={[
              styles.overlay,
              fold &&
                (fold.vertical
                  ? { paddingLeft: fold.first + fold.gap + 12 }
                  : { paddingTop: fold.first + fold.gap + 12 }),
            ]}
          >
            <View style={[styles.card, { backgroundColor: c.card }]}>
              <ScrollView contentContainerStyle={styles.content}>
                <Text style={[styles.title, { color: c.label }]}>
                  {t('settings.' + titles[status], {
                    version: info.latestVersion,
                  })}
                </Text>
                <Text
                  style={{ color: c.secondaryLabel }}
                  accessibilityLiveRegion="polite"
                >
                  {subtitle[status]}
                </Text>
                {status === 'ready' && !!info.notes && (
                  <Text style={{ color: c.label, lineHeight: 21 }}>
                    {cleanReleaseNotes(info.notes)}
                  </Text>
                )}
                {downloading && (
                  <View
                    accessibilityRole="progressbar"
                    accessibilityLabel={t('settings.downloadingTitle')}
                    accessibilityValue={{ min: 0, max: 100, now: percent }}
                    style={[styles.track, { backgroundColor: c.separator }]}
                  >
                    <View
                      style={{
                        backgroundColor: c.accent,
                        width: percent + '%',
                        height: 8,
                      }}
                    />
                  </View>
                )}
                <Pressable
                  accessibilityRole="link"
                  style={styles.link}
                  onPress={() => openPage(info)}
                >
                  <Text style={{ color: c.accent }}>
                    {t('settings.openReleasesPage')}
                  </Text>
                </Pressable>
              </ScrollView>
              <View style={styles.actions}>
                {status === 'ready' || status === 'error' ? (
                  <>
                    {button(t('common.cancel'), close)}
                    {button(
                      t(
                        status === 'ready'
                          ? 'settings.updateNow'
                          : apkPath
                          ? 'settings.retryInstallation'
                          : 'common.retry'
                      ),
                      start,
                      true
                    )}
                  </>
                ) : (
                  button(
                    t(
                      downloading
                        ? 'settings.updateBackground'
                        : 'common.confirm'
                    ),
                    close,
                    true
                  )
                )}
              </View>
            </View>
          </View>
        </Modal>
      )}
    </Context.Provider>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '95%',
    borderRadius: 20,
    padding: 18,
  },
  content: { gap: 10 },
  title: { fontSize: 18, fontWeight: '600' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  link: { minHeight: 44, justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  button: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
});
