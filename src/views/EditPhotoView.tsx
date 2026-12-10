import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { PhotoCropper, type PhotoCropperHandle } from '@/views/components/PhotoCropper';
import { Button, Caption, Card, PageHeader, Photo, Pill, Screen } from '@/views/components/ui';
import { updateProfile, useCurrentUser } from '@/viewModels/users';
import { PHOTO_COMPRESSION_QUALITY, pickImagesFromLibrary } from '@/models/image-picker';
import { addPendingPhoto } from '@/viewModels/pending-photos';
import { exportImage, rotateImage, type EditableImage } from '@/models/photo-edit';
import { uploadPhoto } from '@/models/upload';

type Tool = 'crop' | 'rotate';

const FRAME_HEIGHT = 320;

export default function EditPhotoView() {
  const { from: fromParam } = useLocalSearchParams<{ from?: string }>();
  const fromProfile = (Array.isArray(fromParam) ? fromParam[0] : fromParam) === 'profile';
  const fromCrumb = !fromProfile;
  const { data: currentUser } = useCurrentUser();
  const [image, setImage] = useState<EditableImage>();
  const [rotated, setRotated] = useState(false);
  const [picking, setPicking] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [cropping, setCropping] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const cropper = useRef<PhotoCropperHandle>(null);
  const hasOriginalPhoto = fromProfile && currentUser?.avatar.source != null;
  const [tool, setTool] = useState<Tool>('crop');

  const choosePhotos = async () => {
    setPicking(true);
    setSaveError(undefined);
    try {
      const picked = await pickImagesFromLibrary({
        multiple: fromCrumb,
        selectionLimit: fromCrumb ? 20 : 1,
      });
      if (picked.length === 0) return;

      if (fromCrumb && picked.length > 1) {
        setSaving(true);
        try {
          for (const asset of picked) {
            const { photoId } = await uploadPhoto(asset.uri);
            addPendingPhoto(photoId, asset.uri);
          }
          router.back();
        } catch (error) {
          console.warn(error);
          setSaveError(error instanceof Error ? error.message : 'Could not upload these photos. Try again.');
        } finally {
          setSaving(false);
        }
        return;
      }

      setImage(picked[0]);
      setRotated(false);
      setTool('crop');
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
    ? fromCrumb
      ? 'Choose one photo to crop, or several at once to attach them as-is.'
      : 'Add a photo to crop or rotate it. The original photo stays in your library.'
    : tool === 'crop'
      ? 'Pinch to zoom and drag inside the frame to reframe. The original photo stays in your library.'
      : 'Rotate turns the photo in place. Save to keep this version with the crumb.';

  return (
    <Screen edge="safeArea" topOffset={24} paddingHorizontal={24} scrollEnabled={!cropping}>
      <PageHeader
        back={{ label: fromProfile ? 'Profile' : 'Add a Crumb' }}
        title={{ title: image ? 'Edit this photo.' : 'Add photos.', fontSize: 44, lineHeight: 49.28 }}
        subtitle={
          fromProfile
            ? 'Profile photo · Preview before saving'
            : image
              ? 'A crumb from today · Preview to crop'
              : 'Pick one or many photos for this crumb'
        }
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
            onPress={picking || saving ? undefined : () => void choosePhotos()}
            accessibilityRole="button"
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Card style={styles.placeholder}>
              <Caption align="center">
                {picking
                  ? 'Opening library…'
                  : saving
                    ? 'Uploading photos…'
                    : fromCrumb
                      ? 'No photos selected.\nTap to choose one or more.'
                      : 'No photo selected.\nTap to choose a photo.'}
              </Caption>
            </Card>
          </Pressable>
        )}

        {image ? (
          <>
            <Pill
              label={picking ? 'Opening library…' : 'Replace photo'}
              icon={require('@assets/icons/camera.svg')}
              tintIcons
              tone="default"
              onPress={picking || saving ? undefined : () => void choosePhotos()}
            />

            <View style={styles.tools}>
              <Pill
                label="Crop"
                tone={tool === 'crop' ? 'selected' : 'default'}
                onPress={() => setTool('crop')}
              />
              <Pill
                label="Rotate"
                tone={tool === 'rotate' ? 'selected' : 'default'}
                onPress={() => setTool('rotate')}
              />
            </View>
            {tool === 'rotate' ? (
              <View style={styles.tools}>
                <Pill
                  label={rotating ? 'Rotating…' : 'Rotate left'}
                  size="chip"
                  onPress={rotating ? undefined : () => void rotate(-90)}
                />
                <Pill
                  label={rotating ? 'Rotating…' : 'Rotate right'}
                  size="chip"
                  onPress={rotating ? undefined : () => void rotate(90)}
                />
              </View>
            ) : null}
          </>
        ) : hasOriginalPhoto ? (
          <Pill
            label={picking ? 'Opening library…' : 'Replace photo'}
            icon={require('@assets/icons/camera.svg')}
            tintIcons
            tone="default"
            onPress={picking || saving ? undefined : () => void choosePhotos()}
          />
        ) : null}

        <Caption>{toolHint}</Caption>

        <View style={styles.actions}>
          <Button label="Cancel" variant="secondary" fill onPress={() => router.back()} />
          <Button
            label={saving ? (image ? 'Saving…' : 'Uploading…') : fromProfile ? 'Save photo' : 'Save to day'}
            fill
            onPress={saving || rotating || picking || !image ? undefined : () => void save()}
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
