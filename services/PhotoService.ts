import {launchCamera, ImagePickerResponse} from 'react-native-image-picker';
import RNFS from 'react-native-fs';

class PhotoService {
  private photoDirectory = `${RNFS.DocumentDirectoryPath}/medication_photos`;

  async ensurePhotoDirectory(): Promise<void> {
    const exists = await RNFS.exists(this.photoDirectory);
    if (!exists) {
      await RNFS.mkdir(this.photoDirectory);
    }
  }

  async capturePhoto(): Promise<{success: boolean; photoPath?: string; error?: string}> {
    try {
      await this.ensurePhotoDirectory();

      return new Promise((resolve) => {
        launchCamera(
          {
            mediaType: 'photo',
            quality: 0.8,
            maxWidth: 1920,
            maxHeight: 1920,
            cameraType: 'back',
            saveToPhotos: false,
          },
          async (response: ImagePickerResponse) => {
            if (response.didCancel) {
              resolve({success: false, error: 'cancelled'});
              return;
            }

            if (response.errorCode) {
              let errorMessage = '사진 촬영에 실패했습니다.';

              if (response.errorCode === 'camera_unavailable') {
                errorMessage = '카메라를 사용할 수 없습니다.';
              } else if (response.errorCode === 'permission') {
                errorMessage = '카메라 권한이 필요합니다. 설정에서 권한을 허용해주세요.';
              }

              resolve({success: false, error: errorMessage});
              return;
            }

            if (response.assets && response.assets.length > 0) {
              const asset = response.assets[0];

              if (asset.uri) {
                try {
                  // Copy to our directory with timestamp-based filename
                  const timestamp = new Date().getTime();
                  const fileName = `med_${timestamp}.jpg`;
                  const destPath = `${this.photoDirectory}/${fileName}`;

                  await RNFS.copyFile(asset.uri, destPath);

                  resolve({success: true, photoPath: destPath});
                } catch (error) {
                  resolve({
                    success: false,
                    error: '사진 저장에 실패했습니다.'
                  });
                }
              } else {
                resolve({success: false, error: '사진 경로를 가져올 수 없습니다.'});
              }
            } else {
              resolve({success: false, error: '사진을 가져올 수 없습니다.'});
            }
          }
        );
      });
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '알 수 없는 오류'
      };
    }
  }

  async deletePhoto(photoPath: string): Promise<void> {
    try {
      const exists = await RNFS.exists(photoPath);
      if (exists) {
        await RNFS.unlink(photoPath);
      }
    } catch (error) {
      console.error('[PhotoService] Failed to delete photo:', error);
    }
  }

  async cleanupOldPhotos(daysToKeep: number = 30): Promise<number> {
    try {
      await this.ensurePhotoDirectory();

      const files = await RNFS.readDir(this.photoDirectory);
      const cutoffTime = Date.now() - (daysToKeep * 24 * 60 * 60 * 1000);

      let deletedCount = 0;

      for (const file of files) {
        const fileTime = new Date(file.mtime || 0).getTime();
        if (fileTime < cutoffTime) {
          await RNFS.unlink(file.path);
          deletedCount++;
        }
      }

      return deletedCount;
    } catch (error) {
      console.error('[PhotoService] Failed to cleanup old photos:', error);
      return 0;
    }
  }
}

export default new PhotoService();
