import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { PhotoCropper, type PhotoCropperHandle } from '@/components/PhotoCropper';
import { Button, Caption, Card, PageHeader, Photo, Pill, Screen, SectionHeading, TextField } from '@/components/ui';
import { updateProfile, useCurrentUser } from '@/data';
import { PHOTO_COMPRESSION_QUALITY, pickImageFromLibrary } from '@/lib/image-picker';
import { addPendingPhoto } from '@/lib/pending-photos';
import { exportImage, rotateImage, type EditableImage } from '@/lib/photo-edit';
import { uploadPhoto } from '@/lib/upload';

type Tool = 'crop' | 'rotate';

const FRAME_HEIGHT = 320;

export default function EditPhoto() {
  const { from: fromParam } = useLocalSearchParams<{ from?: string }>();
  const fromProfile = (Array.isArray(fromParam) ? fromParam[0] : fromParam) === 'profile';
  const { data: currentUser } = useCurrentUser();
  const [image, setImage] = useState<EditableImage>();
  const [rotated, setRotated] = useState(false);
  const [picking, setPicking] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [cropping, setCropping] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const cropper = useRef<PhotoCropperHandle>(null);
  const hasOriginalPhoto = fromProfile && currentUser?.avatar.source != null;
  const showsPhoto = image != null || hasOriginalPhoto;
  const [caption, setCaption] = useState(fromProfile ? '' : 'A little pause at Cafe.');
  const [tool, setTool] = useState<Tool>('crop');

  const replacePhoto = async () => {
    setPicking(true);
    try {
      const picked = await pickImageFromLibrary();
      if (picked) {
        setImage(picked);
        setRotated(false);
      }
    } finally {
      setPicking(false);
    }
  };

  const rotate = async (degrees: number) => {
    if (!image || rotating) return;
    setRotating(true);
    setSaveError(undefined);
    try {
      setImage(await rotateImage(image.uri, degrees));
      setRotated(true);
    } catch (error) {
      console.warn(error);
      setSaveError('Could not rotate this photo. Try again.');
    } finally {
      setRotating(false);
    }
  };

  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!image) {
      router.back();
      return;
    }
    setSaving(true);
    setSaveError(undefined);
    try {
      const crop = cropper.current?.getCrop() ?? null;
      const finalUri = crop || rotated ? (await exportImage(image.uri, crop, PHOTO_COMPRESSION_QUALITY)).uri : image.uri;
      const { photoId, storagePath } = await uploadPhoto(finalUri);
      if (fromProfile) await updateProfile({ avatarPath: storagePath });
      else addPendingPhoto(photoId, finalUri);
      router.back();
    } catch (error) {
      console.warn(error);
      setSaveError(error instanceof Error ? error.message : 'Could not save this photo. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const toolHint = !image
    ? 'Add a photo to crop or rotate it. The original photo stays in your library.'
    : tool === 'crop'
      ? 'Pinch to zoom and drag inside the frame to reframe. The original photo stays in your library.'
      : 'Rotate turns the photo in place. Save to keep this version with the crumb.';

  return (
    <Screen edge="safeArea" topOffset={24} paddingHorizontal={24} scrollEnabled={!cropping}>
      <PageHeader
        back={{ label: fromProfile ? 'Profile' : 'Add a Crumb' }}
        title={{ title: 'Edit this photo.', fontSize: 44, lineHeight: 49.28 }}
        subtitle={fromProfile ? 'Profile photo · Preview before saving' : 'A crumb from today · Preview to crop'}
        style={styles.header}
      />

      <View style={styles.content}>
        {image ? (
          <PhotoCropper
            // Remount on a new or rotated image so zoom and position start fresh.
            key={image.uri}
            ref={cropper}
            image={image}
            enabled={tool === 'crop'}
            height={FRAME_HEIGHT}
            square={fromProfile}
            onGestureActiveChange={setCropping}
          />
        ) : hasOriginalPhoto && currentUser ? (
          <Photo photo={currentUser.avatar} style={styles.hero} />
        ) : (
          <Pressable
            onPress={picking ? undefined : replacePhoto}
            accessibilityRole="button"
            style={({ pressed }) => pressed && styles.pressed}>
            <Card style={styles.placeholder}>
              <Caption align="center">{picking ? 'Opening library…' : 'No photo selected.\nTap to choose a photo.'}</Caption>
            </Card>
          </Pressable>
        )}

        {/* Only usable once a photo is showing; with no photo, the empty box above is the way to pick one. */}
        <Pill
          label={picking ? 'Opening library…' : 'Replace photo'}
          icon={require('@assets/icons/camera.svg')}
          tintIcons
          tone={showsPhoto ? 'default' : 'muted'}
          onPress={showsPhoto && !picking ? replacePhoto : undefined}
        />

        <View style={styles.tools}>
          <Pill
            label="Crop"
            tone={image && tool === 'crop' ? 'selected' : image ? 'default' : 'muted'}
            onPress={image ? () => setTool('crop') : undefined}
          />
          <Pill
            label="Rotate"
            tone={image && tool === 'rotate' ? 'selected' : image ? 'default' : 'muted'}
            onPress={image ? () => setTool('rotate') : undefined}
          />
        </View>
        {image && tool === 'rotate' ? (
          <View style={styles.tools}>
            <Pill
              label={rotating ? 'Rotating…' : 'Rotate left'}
              size="chip"
              onPress={rotating ? undefined : () => rotate(-90)}
            />
            <Pill
              label={rotating ? 'Rotating…' : 'Rotate right'}
              size="chip"
              onPress={rotating ? undefined : () => rotate(90)}
            />
          </View>
        ) : null}
        <Caption>{toolHint}</Caption>

        {!fromProfile && (
          <>
            <SectionHeading label="a little caption" fontSize={19} ruleOpacity={0.6} />
            <TextField
              label="Caption"
              value={caption}
              onChangeText={setCaption}
              placeholder="What should this photo remember?"
              helper="Captions stay with this photo on the day you logged."
              multiline
            />
          </>
        )}

        <View style={styles.actions}>
          <Button label="Cancel" variant="secondary" fill onPress={() => router.back()} />
          <Button
            label={saving ? 'Saving…' : fromProfile ? 'Save photo' : 'Save to day'}
            fill
            onPress={saving || rotating ? undefined : save}
          />
        </View>
        {saveError ? <Caption>{saveError}</Caption> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: 24,
  },
  content: {
    gap: 22,
  },
  hero: {
    height: FRAME_HEIGHT,
  },
  placeholder: {
    height: FRAME_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  tools: {
    flexDirection: 'row',
    gap: 8,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
});
