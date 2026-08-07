import React, { useRef, useEffect } from 'react';
// Register the tfjs backends coco-ssd needs (webgl for inference, cpu for its
// post-processing step). coco-ssd itself only imports tfjs-core/converter and
// registers no backend, so without these the model fails to load.
import '@tensorflow/tfjs-backend-cpu';
import '@tensorflow/tfjs-backend-webgl';
import * as cocossd from '@tensorflow-models/coco-ssd';
import * as faceapi from '@vladmandic/face-api';
import Webcam from 'react-webcam';
import { drawRect } from './utilities';
import { Box, Card } from '@mui/material';
import swal from 'sweetalert';
import { UploadClient } from '@uploadcare/upload-client';

const client = new UploadClient({ publicKey: 'e69ab6e5db6d4a41760b' });

// Minimum time between two recorded violations of the same type.
const DETECTION_THROTTLE_MS = 3000;

// Face verification model weights are served from the CRA public folder.
const FACE_MODELS_URI = `${process.env.PUBLIC_URL || ''}/models`;

// Maximum allowed euclidean distance between the enrolled face descriptor and
// the live face descriptor. Above this the person is considered a mismatch.
const FACE_MATCH_THRESHOLD = 0.6;

export default function Home({ updateCheatingLog, enrolledDescriptor }) {
  const webcamRef = useRef(null);
  const canvasRef = useRef(null);
  const detectionIntervalRef = useRef(null);
  // Tracks the last time each violation type was recorded. Lives in a ref so
  // the long-lived detection interval never reads stale render-time state.
  const lastDetectionTimeRef = useRef({});
  // Set once the face recognition models are ready (or failed to load).
  const faceApiReadyRef = useRef(false);
  // The enrolled 128-dim descriptor of the logged-in student, or null.
  const enrolledDescriptorRef = useRef(null);

  const captureScreenshotAndUpload = async (type) => {
    const video = webcamRef.current?.video;

    if (
      !video ||
      video.readyState !== 4 || // ensure video is ready
      video.videoWidth === 0 ||
      video.videoHeight === 0
    ) {
      console.warn('Video not ready for screenshot');
      return null;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext('2d');
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg');
    const file = dataURLtoFile(dataUrl, `cheating_${Date.now()}.jpg`);

    try {
      const result = await client.uploadFile(file);
      return {
        url: result.cdnUrl,
        type: type,
        detectedAt: new Date(),
      };
    } catch (error) {
      console.error('❌ Upload failed:', error);
      return null;
    }
  };

  const handleDetection = async (type) => {
    const now = Date.now();
    const lastTime = lastDetectionTimeRef.current[type] || 0;

    if (now - lastTime < DETECTION_THROTTLE_MS) return;
    lastDetectionTimeRef.current = { ...lastDetectionTimeRef.current, [type]: now };

    // Capture the evidence frame before mutating the shared log.
    const screenshot = await captureScreenshotAndUpload(type);

    // Functional update: always increments from the latest log value, so
    // concurrent detections of different types cannot overwrite each other's
    // counters and previous screenshots are preserved.
    updateCheatingLog((prevLog) => {
      const updatedLog = {
        ...prevLog,
        [`${type}Count`]: (Number(prevLog?.[`${type}Count`]) || 0) + 1,
      };

      if (screenshot) {
        updatedLog.screenshots = [...(prevLog?.screenshots || []), screenshot];
      }

      return updatedLog;
    });

    switch (type) {
      case 'noFace':
        swal('Face Not Visible', 'Warning Recorded', 'warning');
        break;
      case 'multipleFace':
        swal('Multiple Faces Detected', 'Warning Recorded', 'warning');
        break;
      case 'cellPhone':
        swal('Cell Phone Detected', 'Warning Recorded', 'warning');
        break;
      case 'prohibitedObject':
        swal('Prohibited Object Detected', 'Warning Recorded', 'warning');
        break;
      case 'faceMismatch':
        swal('Face Mismatch', 'Warning Recorded', 'warning');
        break;
      default:
        break;
    }
  };

  // Load the face detection / landmark / recognition models used to verify the
  // live face against the student's enrolled descriptor. Failures are non-fatal:
  // the exam still runs, only the face match check is skipped.
  const runFaceApi = async () => {
    try {
      await faceapi.tf.setBackend('webgl');
      await faceapi.tf.ready();
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(FACE_MODELS_URI),
        faceapi.nets.faceLandmark68Net.loadFromUri(FACE_MODELS_URI),
        faceapi.nets.faceRecognitionNet.loadFromUri(FACE_MODELS_URI),
      ]);
      faceApiReadyRef.current = true;
      console.log('Face verification models loaded.');
    } catch (error) {
      console.error('Error loading face verification models:', error);
      faceApiReadyRef.current = false;
    }
  };

  // Compare the live face to the enrolled descriptor. Only fires when a single
  // face is in frame and the student actually has an enrolled descriptor.
  const verifyFace = async (video) => {
    if (!faceApiReadyRef.current) return;
    const enrolled = enrolledDescriptorRef.current;
    if (!enrolled) return;

    let result;
    try {
      result = await faceapi
        .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptor();
    } catch (error) {
      console.error('Face verification error:', error);
      return;
    }

    if (!result) return; // no face: already handled by the noFace check

    const distance = faceapi.euclideanDistance(result.descriptor, Float32Array.from(enrolled));
    if (distance > FACE_MATCH_THRESHOLD) {
      handleDetection('faceMismatch');
    }
  };

  const runCoco = async () => {
    try {
      const net = await cocossd.load();
      console.log('AI model loaded.');
      detectionIntervalRef.current = setInterval(() => detect(net), 1000);
    } catch (error) {
      console.error('Error loading model:', error);
      swal('Error', 'Failed to load AI model. Please refresh the page.', 'error');
    }
  };

  const detect = async (net) => {
    if (webcamRef.current && webcamRef.current.video && webcamRef.current.video.readyState === 4) {
      const video = webcamRef.current.video;
      const videoWidth = video.videoWidth;
      const videoHeight = video.videoHeight;

      webcamRef.current.video.width = videoWidth;
      webcamRef.current.video.height = videoHeight;

      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = videoWidth;
        canvas.height = videoHeight;
      }

      try {
        const obj = await net.detect(video);
        const ctx = canvas?.getContext('2d');
        if (ctx && canvas) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          drawRect(obj, ctx);
        }

        let person_count = 0;
        let faceDetected = false;

        obj.forEach((element) => {
          const detectedClass = element.class;

          if (detectedClass === 'cell phone') handleDetection('cellPhone');
          if (detectedClass === 'book' || detectedClass === 'laptop')
            handleDetection('prohibitedObject');
          if (detectedClass === 'person') {
            faceDetected = true;
            person_count++;
            if (person_count > 1) handleDetection('multipleFace');
          }
        });

        if (!faceDetected) handleDetection('noFace');

        // Identity check against the enrolled face, independent of the
        // object-detection pass above.
        await verifyFace(video);
      } catch (error) {
        console.error('Error during detection:', error);
      }
    }
  };

  // Keep the enrolled descriptor in a ref so the detection interval never reads
  // a stale render-time value.
  useEffect(() => {
    enrolledDescriptorRef.current =
      Array.isArray(enrolledDescriptor) && enrolledDescriptor.length > 0
        ? enrolledDescriptor
        : null;
  }, [enrolledDescriptor]);

  useEffect(() => {
    runCoco();
    runFaceApi();

    // Clear the interval on unmount so detection stops when the exam page is
    // left and no work continues in the background (memory/CPU leak).
    return () => {
      if (detectionIntervalRef.current) {
        clearInterval(detectionIntervalRef.current);
        detectionIntervalRef.current = null;
      }
    };
  }, []);

  return (
    <Box>
      <Card variant="outlined" sx={{ position: 'relative', width: '100%', height: '100%' }}>
        <Webcam
          ref={webcamRef}
          audio={false}
          muted
          screenshotFormat="image/jpeg"
          videoConstraints={{
            width: 640,
            height: 480,
            facingMode: 'user',
          }}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
        <canvas
          ref={canvasRef}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            zIndex: 10,
          }}
        />
      </Card>
    </Box>
  );
}

// Helper to convert base64 to File
function dataURLtoFile(dataUrl, fileName) {
  const arr = dataUrl.split(',');
  const mime = arr[0].match(/:(.*?);/)[1];
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) u8arr[n] = bstr.charCodeAt(n);
  return new File([u8arr], fileName, { type: mime });
}
