import * as ImagePicker from 'expo-image-picker';

/** Lower compression quality to keep uploaded photo storage use small. */
export const PHOTO_COMPRESSION_QUALITY = 0.35;

/** Result of picking an image from the device library. */
export type PickedImage = {
  uri: string;
  width: number;
  height: number;
};

type PickOptions = {
  /** Allow selecting more than one image. Mutually exclusive with system crop editing. */
  multiple?: boolean;
  /** Max images when `multiple` is true. Defaults to 20. */
  selectionLimit?: number;
};

/**
 * Launch the system photo library and return selected images, or an empty array
 * if the user cancelled or permission was denied.
 */
export async function pickImagesFromLibrary(options: PickOptions = {}): Promise<PickedImage[]> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    return [];
  }

  const multiple = options.multiple === true;
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: multiple,
    selectionLimit: multiple ? (options.selectionLimit ?? 20) : 1,
    // System crop UI only works for a single image.
    allowsEditing: !multiple,
    quality: PHOTO_COMPRESSION_QUALITY,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return [];
  }

  return result.assets.map((asset) => ({
    uri: asset.uri,
    width: asset.width,
    height: asset.height,
  }));
}

/**
 * Launch the system photo library and return the first selected image, or null
 * if the user cancelled or permission was denied.
 */
export async function pickImageFromLibrary(): Promise<PickedImage | null> {
  const images = await pickImagesFromLibrary({ multiple: false });
  return images[0] ?? null;
}
