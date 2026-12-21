/**
 * StatsScreen —— 相册年报/统计
 *
 * UnifiedDataService.getAlbumStats() 纯本地聚合：总量/体积/年度分布/Top分类/Top城市/
 * 拍照最多的一天/最长视频/AI 描述覆盖率。可玩可晒，零联网。
 */
import React, { useState, useCallback, useRef } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, StyleSheet, Share, Platform, NativeModules, Alert } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { useTranslation } from 'react-i18next';
import { SafeAreaView, Icon, useFocusEffect } from '../../adapters/WebAdapters';
import UnifiedDataService from '../../services/UnifiedDataService';
import configService from '../../services/ConfigService';
import { useIosColors } from '../../ui/ios/theme';
import { formatDuration, formatCityName } from '../../components/shared/categoryUI';
import VIcon from '../../components/shared/VIcon';

function fmtBytes(b) {
  const n = Number(b) || 0;
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(2)} GB`;
  if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(n / 1024))} KB`;
}

export default function StatsScreen({ navigation }) {
  const { t, i18n } = useTranslation('common');
  const c = useIosColors();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [customCats, setCustomCats] = useState([]); // 自定义分类 {id,name}：Top 分类要按名称展示
  const shotRef = useRef(null);

  /** 年报分享成图：截取整页内容 → iOS 系统分享 / 安卓走现有 MultiImageShare（content:// 授权齐全） */
  const shareReport = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      // 截内部内容 View（完整高度、含屏外部分）；snapshotContentContainer 对 ScrollView
      // 整体截图在 iOS 上易崩，改为标准做法：内容包一层 View 直接截它。
      // 文件名 ImagePilot 开头（分享出去对方看到的名字）
      const day = new Date();
      const stamp = `${day.getFullYear()}${String(day.getMonth() + 1).padStart(2, '0')}${String(day.getDate()).padStart(2, '0')}`;
      const uri = await captureRef(shotRef, {
        format: 'png', quality: 0.95, result: 'tmpfile',
        fileName: `ImagePilot-Report-${stamp}`,
      });
      const fileUrl = uri.startsWith('file://') ? uri : `file://${uri}`;
      if (Platform.OS === 'ios') {
        await Share.share({ url: fileUrl });
      } else {
        // 安卓：模块注册名是 MultiImageShareModule；shareFile 接文件路径并内部走 FileProvider
        const ms = NativeModules.MultiImageShareModule;
        if (ms && typeof ms.shareFile === 'function') {
          await ms.shareFile(fileUrl.replace(/^file:\/\//, ''), 'image/png', t('stats.title', { defaultValue: '相册报告' }));
        } else {
          await Share.share({ message: fileUrl });
        }
      }
    } catch (e) {
      Alert.alert(t('common.tip', { defaultValue: '提示' }), e?.message || t('stats.shareFailed', { defaultValue: '分享失败' }));
    } finally {
      setSharing(false);
    }
  };

  useFocusEffect(useCallback(() => {
    (async () => {
      setLoading(true);
      try {
        // 自定义分类名与统计并行取（Top 分类里自定义 id 要解析成用户起的名字）
        const [s, cfg] = await Promise.all([
          UnifiedDataService.getAlbumStats(),
          (async () => {
            try {
              const cfgSvc = (await import('../../services/llm/adapters/UnifiedDataConfigService')).default;
              return await cfgSvc.getAIProviderConfig();
            } catch (_) { return null; }
          })(),
        ]);
        setCustomCats(Array.isArray(cfg?.customCategories) ? cfg.customCategories : []);
        setStats(s);
      }
      finally { setLoading(false); }
    })();
  }, []));

  const catName = (cid) => {
    try {
      const m = configService.getCategoryNameMap() || {};
      const isEn = String(i18n?.language || '').startsWith('en');
      const builtIn = m[cid] && (isEn ? (m[cid].english || m[cid].chinese) : (m[cid].chinese || m[cid].english));
      if (builtIn) return builtIn;
      // 自定义分类：内置名表里没有，按 id 找用户起的名称（否则显示原始 id）
      const cu = customCats.find((x) => x && x.id === cid);
      return (cu && cu.name) || cid;
    } catch (_) { return cid; }
  };

  const Card = ({ children }) => (
    <View style={[styles.card, { backgroundColor: c.card }]}>{children}</View>
  );
  const Row = ({ label, value }) => (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { color: c.secondaryLabel }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: c.label }]}>{value}</Text>
    </View>
  );

  const maxYear = stats && stats.years.length > 0 ? Math.max(...stats.years.map(([, n]) => n)) : 1;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: c.groupedBg || '#F2F2F7' }]}>
      <View style={[styles.header, { backgroundColor: c.card, borderBottomColor: c.separator }]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={() => navigation.goBack()} style={styles.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Icon name="arrow-back-ios" size={20} color={c.accent || '#007AFF'} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: c.label }]}>{t('stats.title', { defaultValue: '相册报告' })}</Text>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={shareReport}
          disabled={sharing || loading || !stats}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          {sharing
            ? <ActivityIndicator size="small" color={c.accent || '#007AFF'} />
            : <Icon name="ios-share" size={22} color={c.accent || '#007AFF'} />}
        </TouchableOpacity>
      </View>

      {loading || !stats ? (
        <View style={styles.center}><ActivityIndicator color={c.accent || '#007AFF'} /></View>
      ) : (
        <ScrollView style={{ backgroundColor: c.groupedBg || '#F2F2F7' }} contentContainerStyle={{ width:'100%', maxWidth:760, alignSelf:'center', padding: 12, paddingBottom: 32 }}>
          <View ref={shotRef} collapsable={false} style={{ backgroundColor: c.groupedBg || '#F2F2F7' }}>
          {/* 总览 */}
          <Card>
            <View style={styles.cardTitleRow}><VIcon name="cube" size={17} color="#0A84FF" /><Text style={[styles.cardTitle, { color: c.label }]}>{t('stats.overview', { defaultValue: '总览' })}</Text></View>
            <Row label={t('stats.photos', { defaultValue: '照片' })} value={`${stats.photos}`} />
            <Row label={t('stats.videos', { defaultValue: '视频' })} value={`${stats.videos}${stats.videoSeconds > 0 ? ` · ${t('stats.totalDuration', { defaultValue: '合计' })} ${formatDuration(stats.videoSeconds)}` : ''}`} />
            <Row label={t('stats.storage', { defaultValue: '占用空间' })} value={fmtBytes(stats.totalBytes)} />
            {stats.earliest ? (
              <Row label={t('stats.span', { defaultValue: '时间跨度' })}
                value={`${new Date(stats.earliest).getFullYear()} ~ ${new Date(stats.latest).getFullYear()}`} />
            ) : null}
            <Row label={t('stats.aiCoverage', { defaultValue: 'AI 描述覆盖' })}
              value={`${stats.total > 0 ? Math.round((stats.withDesc / stats.total) * 100) : 0}%`} />
          </Card>

          {/* 年度分布 */}
          {stats.years.length > 0 && (
            <Card>
              <View style={styles.cardTitleRow}><VIcon name="bar-chart" size={17} color="#34C759" /><Text style={[styles.cardTitle, { color: c.label }]}>{t('stats.byYear', { defaultValue: '年度分布' })}</Text></View>
              {stats.years.map(([year, n]) => (
                <View key={year} style={styles.barRow}>
                  <Text style={[styles.barLabel, { color: c.secondaryLabel }]}>{year}</Text>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${Math.max(3, Math.round((n / maxYear) * 100))}%`, backgroundColor: c.accent || '#007AFF' }]} />
                  </View>
                  <Text style={[styles.barValue, { color: c.label }]}>{n}</Text>
                </View>
              ))}
            </Card>
          )}

          {/* Top 分类 */}
          {stats.topCategories.length > 0 && (
            <Card>
              <View style={styles.cardTitleRow}><VIcon name="pricetags" size={17} color="#FF9500" /><Text style={[styles.cardTitle, { color: c.label }]}>{t('stats.topCategories', { defaultValue: '最常拍的内容' })}</Text></View>
              {stats.topCategories.map(([cid, n], i) => (
                <Row key={cid} label={`${i + 1}. ${catName(cid)}`} value={`${n}`} />
              ))}
            </Card>
          )}

          {/* Top 城市 */}
          {stats.topCities.length > 0 && (
            <Card>
              <View style={styles.cardTitleRow}><VIcon name="map" size={17} color="#AF52DE" /><Text style={[styles.cardTitle, { color: c.label }]}>{t('stats.topCities', { defaultValue: '城市足迹 Top5' })}</Text></View>
              {stats.topCities.map(([city, n], i) => (
                <Row key={city} label={`${i + 1}. ${formatCityName(city) || city}`} value={`${n}`} />
              ))}
            </Card>
          )}

          {/* 趣味之最 */}
          <Card>
            <View style={styles.cardTitleRow}><VIcon name="trophy" size={17} color="#FFD60A" /><Text style={[styles.cardTitle, { color: c.label }]}>{t('stats.fun', { defaultValue: '相册之最' })}</Text></View>
            {stats.busiestDay ? (
              <Row label={t('stats.busiestDay', { defaultValue: '拍得最多的一天' })} value={`${stats.busiestDay.day} · ${stats.busiestDay.count}`} />
            ) : null}
            {stats.longestVideo && (stats.longestVideo.duration || 0) > 0 ? (
              <Row label={t('stats.longestVideo', { defaultValue: '最长的视频' })} value={formatDuration(stats.longestVideo.duration)} />
            ) : null}
            {!stats.busiestDay && !(stats.longestVideo && stats.longestVideo.duration > 0) ? (
              <Text style={[styles.rowLabel, { color: c.tertiaryLabel }]}>{t('stats.funEmpty', { defaultValue: '扫描后这里会更精彩' })}</Text>
            ) : null}
          </Card>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  backBtn: { width: 44, minHeight: 44, justifyContent: 'center' },
  title: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 12, padding: 14, marginBottom: 10 },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  rowLabel: { fontSize: 14 },
  rowValue: { fontSize: 14, fontWeight: '600' },
  barRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  barLabel: { width: 44, fontSize: 13 },
  barTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: 'rgba(120,120,128,0.12)', marginHorizontal: 8, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 5 },
  barValue: { width: 52, fontSize: 13, textAlign: 'right' },
});
