package com.imageclassifier.v2;

import android.app.Activity;
import android.graphics.Rect;
import android.view.View;
import androidx.core.content.ContextCompat;
import androidx.core.util.Consumer;
import androidx.window.java.layout.WindowInfoTrackerCallbackAdapter;
import androidx.window.layout.DisplayFeature;
import androidx.window.layout.FoldingFeature;
import androidx.window.layout.WindowInfoTracker;
import androidx.window.layout.WindowLayoutInfo;
import com.facebook.react.ReactPackage;
import com.facebook.react.bridge.*;
import com.facebook.react.uimanager.*;
import com.facebook.react.uimanager.events.RCTEventEmitter;
import java.util.*;

public final class WindowProbePackage implements ReactPackage {
  public List<NativeModule> createNativeModules(ReactApplicationContext context) {
    return Collections.emptyList();
  }
  public List<ViewManager> createViewManagers(ReactApplicationContext context) {
    return Collections.singletonList(new Manager());
  }
  private static final class Manager extends SimpleViewManager<Probe> {
    public String getName() { return "IPWindowProbe"; }
    protected Probe createViewInstance(ThemedReactContext context) { return new Probe(context); }
    public Map<String,Object> getExportedCustomDirectEventTypeConstants() {
      // React Native merges default events into this map during registration.
      Map<String, Object> events = new HashMap<>();
      events.put("topGeometry", new HashMap<>(Collections.singletonMap("registrationName", "onGeometry")));
      return events;
    }
  }
  private static final class Probe extends View {
    private final ThemedReactContext context;
    private final WindowInfoTrackerCallbackAdapter tracker;
    private WindowLayoutInfo info;
    private final Consumer<WindowLayoutInfo> listener = it -> { info = it; publish(); };
    Probe(ThemedReactContext context) {
      super(context);
      this.context = context;
      tracker = new WindowInfoTrackerCallbackAdapter(WindowInfoTracker.getOrCreate(context));
    }
    protected void onAttachedToWindow() {
      super.onAttachedToWindow();
      Activity activity = context.getCurrentActivity();
      if (activity != null) tracker.addWindowLayoutInfoListener(activity, ContextCompat.getMainExecutor(context), listener);
    }
    protected void onDetachedFromWindow() {
      tracker.removeWindowLayoutInfoListener(listener);
      super.onDetachedFromWindow();
    }
    protected void onLayout(boolean changed, int l, int t, int r, int b) {
      super.onLayout(changed,l,t,r,b);
      if (changed) publish();
    }
    private void publish() {
      if (!isAttachedToWindow() || getWidth() == 0 || info == null) return;
      int[] origin = new int[2];
      getLocationInWindow(origin);
      float density = getResources().getDisplayMetrics().density;
      WritableMap data = Arguments.createMap();
      data.putDouble("width",getWidth()/density);
      data.putDouble("height",getHeight()/density);
      for (DisplayFeature feature : info.getDisplayFeatures()) {
        if (!(feature instanceof FoldingFeature)) continue;
        FoldingFeature fold = (FoldingFeature)feature;
        if (!fold.isSeparating() && fold.getOcclusionType() != FoldingFeature.OcclusionType.FULL) continue;
        Rect rect = fold.getBounds();
        boolean vertical = fold.getOrientation() == FoldingFeature.Orientation.VERTICAL;
        WritableMap gap = Arguments.createMap();
        gap.putBoolean("vertical",vertical);
        gap.putDouble("start",(vertical ? rect.left-origin[0] : rect.top-origin[1])/density);
        gap.putDouble("end",(vertical ? rect.right-origin[0] : rect.bottom-origin[1])/density);
        data.putMap("fold",gap);
        break;
      }
      context.getJSModule(RCTEventEmitter.class).receiveEvent(getId(),"topGeometry",data);
    }
  }
}
