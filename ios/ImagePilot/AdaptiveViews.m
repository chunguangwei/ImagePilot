#import <UIKit/UIKit.h>
#import <React/RCTViewManager.h>

// Background only. Keeping controls as siblings preserves hit testing and VoiceOver.
@interface IPGlassView : UIVisualEffectView
@property(nonatomic) BOOL dark;
@end
@implementation IPGlassView
- (void)setDark:(BOOL)dark {
  _dark = dark;
  self.overrideUserInterfaceStyle = dark ? UIUserInterfaceStyleDark : UIUserInterfaceStyleLight;
}
@end
@interface IPGlassManager : RCTViewManager
@end
@implementation IPGlassManager
RCT_EXPORT_MODULE(IPGlass)
RCT_EXPORT_VIEW_PROPERTY(dark, BOOL)
- (UIView *)view {
  UIVisualEffect *effect = [UIBlurEffect effectWithStyle:UIBlurEffectStyleSystemMaterial];
#if __IPHONE_OS_VERSION_MAX_ALLOWED >= 260000
  if (@available(iOS 26.0, *)) effect = [UIGlassEffect effectWithStyle:UIGlassEffectStyleRegular];
#endif
  IPGlassView *view = [[IPGlassView alloc] initWithEffect:effect];
  view.userInteractionEnabled = NO;
  return view;
}
@end

@interface IPWindowProbe : UIView
@property(nonatomic, copy) RCTDirectEventBlock onGeometry;
@property(nonatomic, copy) NSDictionary *previous;
@end
@implementation IPWindowProbe
// A 180-degree turn changes the notch edge without changing the view size.
- (void)didMoveToWindow {
  [super didMoveToWindow];
  NSNotificationCenter *center = NSNotificationCenter.defaultCenter;
  [center removeObserver:self name:@"IPSceneGeometryChanged" object:nil];
  if (self.window.windowScene) {
    [center addObserver:self selector:@selector(sceneGeometryChanged:)
                   name:@"IPSceneGeometryChanged" object:self.window.windowScene];
    [self setNeedsLayout];
  }
}
- (void)sceneGeometryChanged:(NSNotification *)notification {
  [self setNeedsLayout];
}
- (void)setOnGeometry:(RCTDirectEventBlock)callback {
  _onGeometry = [callback copy];
  self.previous = nil;
  [self setNeedsLayout];
}
- (void)safeAreaInsetsDidChange { [super safeAreaInsetsDidChange]; [self setNeedsLayout]; }
- (void)traitCollectionDidChange:(UITraitCollection *)previous {
  [super traitCollectionDidChange:previous];
  [self setNeedsLayout];
}
- (void)layoutSubviews {
  [super layoutSubviews];
  if (!_onGeometry || !self.window || CGRectIsEmpty(self.bounds)) return;
  NSMutableDictionary *info = [@{@"regular":@(self.traitCollection.horizontalSizeClass == UIUserInterfaceSizeClassRegular),
                                 @"width":@(self.bounds.size.width), @"height":@(self.bounds.size.height)} mutableCopy];
#if __IPHONE_OS_VERSION_MAX_ALLOWED >= 270100
  if (@available(iOS 27.1, *)) {
    for (UIViewReservedRegion *region in [self reservedRegionsOfKind:UIViewReservedRegionKind.divisionRegionKind]) {
      CGRect f = region.frame;
      if (!region.active) continue;
      BOOL vertical = f.size.height > f.size.width;
      info[@"fold"] = @{@"vertical":@(vertical), @"start":@(vertical ? CGRectGetMinX(f) : CGRectGetMinY(f)),
                        @"end":@(vertical ? CGRectGetMaxX(f) : CGRectGetMaxY(f))};
      break;
    }
    NSMutableArray *occlusions = [NSMutableArray array];
    for (UIViewReservedRegion *region in [self reservedRegionsOfKind:UIViewReservedRegionKind.occlusionRegionKind]) {
      CGRect f = CGRectIntersection(region.frame, self.bounds);
      if (CGRectIsEmpty(f) || !region.active) continue;
      [occlusions addObject:@{@"x":@(CGRectGetMinX(f)), @"y":@(CGRectGetMinY(f)),
                              @"width":@(f.size.width), @"height":@(f.size.height)}];
    }
    info[@"occlusions"] = occlusions;
  }
#endif
  if (![self.previous isEqual:info]) { self.previous = info; _onGeometry(info); }
}
@end
@interface IPWindowProbeManager : RCTViewManager
@end
@implementation IPWindowProbeManager
RCT_EXPORT_MODULE(IPWindowProbe)
RCT_EXPORT_VIEW_PROPERTY(onGeometry, RCTDirectEventBlock)
- (UIView *)view { return [IPWindowProbe new]; }
@end
