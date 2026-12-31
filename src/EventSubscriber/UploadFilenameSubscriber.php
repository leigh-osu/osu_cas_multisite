<?php

namespace Drupal\osu_cas_multisite\EventSubscriber;

use Drupal\Core\File\Event\FileUploadSanitizeNameEvent;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;

/**
 * Keeps shell wildcard characters out of uploaded file names.
 *
 * ImageMagick 6, which is what Acquia runs, treats [ ] { } * and ? in a file
 * name as a wildcard pattern rather than as part of the name. It then fails to
 * open the file, so the upload has no dimensions and every image style of it
 * is a 404: the original is stored intact but shows as a blank image wherever
 * a thumbnail or a scaled copy is used. ImageMagick 7 (local) does not do
 * this, which is why it cannot be seen in development.
 *
 * Editors meet it without typing anything unusual. Pasting an image address
 * into the Windows file chooser makes Windows download the image to its
 * cache first, under a name like "photo[1].jpg", and that is the name
 * uploaded.
 *
 * Only those six characters are replaced, so every other name is stored
 * exactly as it was uploaded: "photo[1].jpg" becomes "photo-1.jpg". Core's own
 * sanitisation options (file.settings) are all off on this site and would
 * rename far more than this needs.
 */
class UploadFilenameSubscriber implements EventSubscriberInterface {

  /**
   * {@inheritdoc}
   */
  public static function getSubscribedEvents(): array {
    return [FileUploadSanitizeNameEvent::class => 'sanitizeFilename'];
  }

  /**
   * Replaces wildcard characters in the name of a file being uploaded.
   */
  public function sanitizeFilename(FileUploadSanitizeNameEvent $event): void {
    $filename = $event->getFilename();
    $clean = self::clean($filename);
    if ($clean !== $filename) {
      $event->setFilename($clean);
    }
  }

  /**
   * The file name with wildcard characters replaced by single dashes.
   */
  public static function clean(string $filename): string {
    if (!preg_match('/[\[\]{}*?]/', $filename)) {
      return $filename;
    }
    $extension = '';
    $name = $filename;
    $dot = strrpos($filename, '.');
    if ($dot !== FALSE && $dot > 0) {
      $name = substr($filename, 0, $dot);
      $extension = substr($filename, $dot);
    }
    $name = preg_replace('/[\[\]{}*?]+/', '-', $name);
    $extension = preg_replace('/[\[\]{}*?]+/', '', $extension);
    // No doubled, leading or trailing dashes left behind by the replacement.
    $name = preg_replace(['/-{2,}/', '/-+(?=\.)/'], ['-', ''], $name);
    $name = trim($name, '-');
    if ($name === '') {
      $name = 'file';
    }
    return $name . $extension;
  }

}
