// Fabrique les vidéos d'exemple de tests/fixtures/ : vrais fichiers MP4, H.264,
// dont on connaît la cadence d'enregistrement exacte.
//
// Lancer :  ./outils/video/generer-videos-exemple.sh
//
// Pourquoi : les tests doivent vérifier que CLUB XI lit la cadence DANS le fichier
// et ne la devine jamais (TRD §6). Il faut donc un fichier dont la cadence est connue.
// Le mouvement imité est une détente : 0,50 s de vol, soit h = 30,7 cm.

#import <AVFoundation/AVFoundation.h>
#import <CoreMedia/CoreMedia.h>
#import <CoreVideo/CoreVideo.h>
#import <Foundation/Foundation.h>

static const size_t kLargeur = 160;
static const size_t kHauteur = 120;

static CVPixelBufferRef imageDeSaut(int indice, int imageDecollage, int imageAtterrissage) {
  CVPixelBufferRef tampon = NULL;
  NSDictionary *options = @{(id)kCVPixelBufferCGImageCompatibilityKey : @YES};
  CVReturn resultat =
      CVPixelBufferCreate(kCFAllocatorDefault, kLargeur, kHauteur, kCVPixelFormatType_32BGRA,
                          (__bridge CFDictionaryRef)options, &tampon);
  if (resultat != kCVReturnSuccess || tampon == NULL) {
    fprintf(stderr, "tampon d'image impossible à créer\n");
    exit(1);
  }

  CVPixelBufferLockBaseAddress(tampon, 0);
  uint8_t *pixels = (uint8_t *)CVPixelBufferGetBaseAddress(tampon);
  size_t octetsParLigne = CVPixelBufferGetBytesPerRow(tampon);

  // Fond noir profond de la charte (#050A09), en BGRA.
  for (size_t y = 0; y < kHauteur; y++) {
    for (size_t x = 0; x < kLargeur; x++) {
      uint8_t *p = pixels + y * octetsParLigne + x * 4;
      p[0] = 0x09;
      p[1] = 0x0A;
      p[2] = 0x05;
      p[3] = 0xFF;
    }
  }

  // Hauteur du « joueur » : parabole entre le décollage et l'atterrissage.
  double elevation = 0.0;
  if (indice > imageDecollage && indice < imageAtterrissage) {
    double duree = (double)(imageAtterrissage - imageDecollage);
    double avancement = (double)(indice - imageDecollage) / duree;
    elevation = 4.0 * avancement * (1.0 - avancement);  // 0 → 1 → 0
  }
  const double hauteurMax = 60.0;
  int basDuBloc = (int)kHauteur - 20 - (int)(elevation * hauteurMax);
  const int tailleBloc = 16;

  // Bloc vert citron (#5AF502) : le repère que l'œil suit image par image.
  for (int y = basDuBloc - tailleBloc; y < basDuBloc; y++) {
    if (y < 0 || y >= (int)kHauteur) continue;
    for (int x = (int)kLargeur / 2 - tailleBloc / 2; x < (int)kLargeur / 2 + tailleBloc / 2;
         x++) {
      uint8_t *p = pixels + (size_t)y * octetsParLigne + (size_t)x * 4;
      p[0] = 0x02;
      p[1] = 0xF5;
      p[2] = 0x5A;
      p[3] = 0xFF;
    }
  }

  // Compteur d'images : une barre blanche qui avance d'un pixel par image.
  // Si le navigateur saute des images, ça se voit à l'œil nu.
  int xBarre = indice % (int)kLargeur;
  for (int y = 0; y < 6; y++) {
    uint8_t *p = pixels + (size_t)y * octetsParLigne + (size_t)xBarre * 4;
    p[0] = 0xF5;
    p[1] = 0xF7;
    p[2] = 0xF2;
    p[3] = 0xFF;
  }

  CVPixelBufferUnlockBaseAddress(tampon, 0);
  return tampon;
}

static void genererVideo(NSString *chemin, int cadence, int nombreImages, int imageDecollage,
                         int imageAtterrissage) {
  NSURL *url = [NSURL fileURLWithPath:chemin];
  [[NSFileManager defaultManager] removeItemAtURL:url error:NULL];

  NSError *erreur = nil;
  AVAssetWriter *graveur = [[AVAssetWriter alloc] initWithURL:url
                                                     fileType:AVFileTypeMPEG4
                                                        error:&erreur];
  if (graveur == nil) {
    fprintf(stderr, "ouverture impossible : %s\n", erreur.localizedDescription.UTF8String);
    exit(1);
  }

  NSDictionary *reglages = @{
    AVVideoCodecKey : AVVideoCodecTypeH264,
    AVVideoWidthKey : @(kLargeur),
    AVVideoHeightKey : @(kHauteur),
    AVVideoCompressionPropertiesKey : @{
      AVVideoAverageBitRateKey : @400000,
      AVVideoMaxKeyFrameIntervalKey : @60,
      AVVideoProfileLevelKey : AVVideoProfileLevelH264BaselineAutoLevel,
    },
  };
  AVAssetWriterInput *entree =
      [AVAssetWriterInput assetWriterInputWithMediaType:AVMediaTypeVideo
                                        outputSettings:reglages];
  entree.expectsMediaDataInRealTime = NO;
  AVAssetWriterInputPixelBufferAdaptor *adaptateur = [AVAssetWriterInputPixelBufferAdaptor
      assetWriterInputPixelBufferAdaptorWithAssetWriterInput:entree
                                 sourcePixelBufferAttributes:@{
                                   (id)kCVPixelBufferPixelFormatTypeKey :
                                       @(kCVPixelFormatType_32BGRA)
                                 }];
  [graveur addInput:entree];
  [graveur startWriting];
  [graveur startSessionAtSourceTime:kCMTimeZero];

  for (int indice = 0; indice < nombreImages; indice++) {
    while (!entree.isReadyForMoreMediaData) usleep(1000);
    CVPixelBufferRef image = imageDeSaut(indice, imageDecollage, imageAtterrissage);
    CMTime horodatage = CMTimeMake(indice, cadence);
    if (![adaptateur appendPixelBuffer:image withPresentationTime:horodatage]) {
      fprintf(stderr, "image %d refusée : %s\n", indice,
              graveur.error.localizedDescription.UTF8String);
      exit(1);
    }
    CVPixelBufferRelease(image);
  }

  [entree markAsFinished];
  dispatch_semaphore_t attente = dispatch_semaphore_create(0);
  [graveur finishWritingWithCompletionHandler:^{
    dispatch_semaphore_signal(attente);
  }];
  dispatch_semaphore_wait(attente, DISPATCH_TIME_FOREVER);

  if (graveur.status != AVAssetWriterStatusCompleted) {
    fprintf(stderr, "échec : %s\n", graveur.error.localizedDescription.UTF8String);
    exit(1);
  }
  printf("écrit : %s · %d images/s · %d images\n", chemin.UTF8String, cadence, nombreImages);
}

int main(void) {
  @autoreleasepool {
    NSString *dossier =
        [[[NSFileManager defaultManager] currentDirectoryPath] stringByAppendingPathComponent:
            @"tests/fixtures"];
    [[NSFileManager defaultManager] createDirectoryAtPath:dossier
                              withIntermediateDirectories:YES
                                               attributes:nil
                                                    error:NULL];

    // Détente filmée à 240 images/s : vol de l'image 60 à l'image 180,
    // soit 120 images = 0,50 s = 30,7 cm.
    genererVideo([dossier stringByAppendingPathComponent:@"detente-240ips.mp4"], 240, 264, 60,
                 180);

    // Vidéo ordinaire à 30 images/s : doit être refusée par l'application.
    genererVideo([dossier stringByAppendingPathComponent:@"video-ordinaire-30ips.mp4"], 30, 45,
                 8, 23);
  }
  return 0;
}
