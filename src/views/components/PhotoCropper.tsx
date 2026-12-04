import { Image } from 'expo-image';
import { useEffect, useImperativeHandle, useState, type Ref } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { clamp, coverScale, cropRectFor, MAX_ZOOM, maxTranslate, type CropRect, type EditableImage } from '@/models/photo-edit';
import { colors, radii } from '@/views/theme';

export type PhotoCropperHandle = {
  /** The visible area in image pixels, or null if the user never zoomed or dragged. */
  getCrop: () => CropRect | null;
};

type Props = {
  image: EditableImage;
  /** When false the photo is shown as-is and ignores touches. */
  enabled: boolean;
  /** Frame height in points; width fills the parent. `square` makes the frame width match its height. */
  height: number;
  square?: boolean;
  /** Called with true when a finger goes down on the photo and false when all gestures end. */
  onGestureActiveChange?: (active: boolean) => void;
  style?: StyleProp<ViewStyle>;
  ref?: Ref<PhotoCropperHandle>;
};

/** Shows a photo inside a fixed frame; pinch to zoom and drag to choose the visible area. */
export function PhotoCropper({ image, enabled, height, square, onGestureActiveChange, style, ref }: Props) {
  const [layoutWidth, setLayoutWidth] = useState(0);
  const frameWidth = square ? Math.min(layoutWidth, height) : layoutWidth;
  const frame = { width: frameWidth, height };

  const scale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const imageSize = useSharedValue({ width: image.width, height: image.height });
  const frameSize = useSharedValue(frame);
  const activeGestures = useSharedValue(0);
  const [edited, setEdited] = useState(false);

  useEffect(() => {
    imageSize.set({ width: image.width, height: image.height });
    frameSize.set({ width: frameWidth, height });
  }, [image.width, image.height, frameWidth, height, imageSize, frameSize]);

  useImperativeHandle(ref, () => ({
    getCrop: () => {
      if (!edited || frame.width === 0) return null;
      return cropRectFor(image, frame, {
        scale: scale.get(),
        translateX: translateX.get(),
        translateY: translateY.get(),
      });
    },
  }));

  const markEdited = () => setEdited(true);
  const reportActive = (active: boolean) => onGestureActiveChange?.(active);

  const gestureStarted = () => {
    'worklet';
    activeGestures.set(activeGestures.get() + 1);
    if (activeGestures.get() === 1) scheduleOnRN(reportActive, true);
  };
  const gestureEnded = () => {
    'worklet';
    activeGestures.set(Math.max(0, activeGestures.get() - 1));
    if (activeGestures.get() === 0) scheduleOnRN(reportActive, false);
  };
  const clampTranslation = () => {
    'worklet';
    const max = maxTranslate(imageSize.get(), frameSize.get(), scale.get());
    translateX.set(clamp(translateX.get(), -max.x, max.x));
    translateY.set(clamp(translateY.get(), -max.y, max.y));
  };

  const pan = usePanGesture({
    enabled,
    onBegin: gestureStarted,
    onActivate: () => {
      'worklet';
      scheduleOnRN(markEdited);
    },
    onUpdate: (event) => {
      'worklet';
      translateX.set(translateX.get() + event.changeX);
      translateY.set(translateY.get() + event.changeY);
      clampTranslation();
    },
    onFinalize: gestureEnded,
  });

  const pinch = usePinchGesture({
    enabled,
    onBegin: gestureStarted,
    onActivate: () => {
      'worklet';
      scheduleOnRN(markEdited);
    },
    onUpdate: (event) => {
      'worklet';
      scale.set(clamp(scale.get() * event.scaleChange, 1, MAX_ZOOM));
      clampTranslation();
    },
    onFinalize: gestureEnded,
  });

  const gesture = useSimultaneousGestures(pan, pinch);

  const imageStyle = useAnimatedStyle(() => {
    const f = frameSize.get();
    const img = imageSize.get();
    const k = f.width > 0 ? coverScale(img, f) : 0;
    const width = img.width * k;
    const height = img.height * k;
    return {
      width,
      height,
      left: (f.width - width) / 2,
      top: (f.height - height) / 2,
      transform: [{ translateX: translateX.get() }, { translateY: translateY.get() }, { scale: scale.get() }],
    };
  });

  const onLayout = (event: LayoutChangeEvent) => setLayoutWidth(event.nativeEvent.layout.width);

  return (
    <View style={[styles.container, { height }, style]} onLayout={onLayout}>
      <GestureDetector gesture={gesture}>
        <View style={[styles.frame, frame]}>
          <Animated.View style={[styles.image, imageStyle]}>
            <Image source={{ uri: image.uri }} style={StyleSheet.absoluteFill} contentFit="fill" />
          </Animated.View>
          {enabled ? <View pointerEvents="none" style={styles.grid} /> : null}
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  frame: {
    overflow: 'hidden',
    borderRadius: radii.card,
    backgroundColor: colors.track,
  },
  image: {
    position: 'absolute',
  },
  grid: {
    ...StyleSheet.absoluteFill,
    borderRadius: radii.card,
    borderWidth: 2,
    borderColor: colors.white,
    opacity: 0.8,
  },
});
