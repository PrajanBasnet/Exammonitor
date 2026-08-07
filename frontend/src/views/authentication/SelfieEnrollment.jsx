import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Box, Button, CircularProgress, Stack, Typography, Alert } from '@mui/material';
import Webcam from 'react-webcam';
import * as faceapi from '@vladmandic/face-api';
import { UploadClient } from '@uploadcare/upload-client';

const uploadClient = new UploadClient({ publicKey: 'e69ab6e5db6d4a41760b' });

const MODELS_URI = `${process.env.PUBLIC_URL || ''}/models`;
// Two captures of the same person should be very close together. Anything
// farther apart than this means the capture was bad or a different person
// appears, so we ask the student to try again.
const ENROLLMENT_SELF_MATCH_THRESHOLD = 0.5;

const MODEL_STATUS = { idle: 'idle', loading: 'loading', ready: 'ready', error: 'error' };

const dataURLtoFile = (dataUrl, fileName) => {
  const arr = dataUrl.split(',');
  const mime = arr[0].match(/:(.*?);/)[1];
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) u8arr[n] = bstr.charCodeAt(n);
  return new File([u8arr], fileName, { type: mime });
};

const SelfieEnrollment = ({ value, onChange }) => {
  const webcamRef = useRef(null);
  const [modelStatus, setModelStatus] = useState(MODEL_STATUS.idle);
  const [captures, setCaptures] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadModels = useCallback(async () => {
    setModelStatus(MODEL_STATUS.loading);
    try {
      await faceapi.tf.setBackend('webgl');
      await faceapi.tf.ready();
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODELS_URI),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODELS_URI),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODELS_URI),
      ]);
      setModelStatus(MODEL_STATUS.ready);
    } catch (err) {
      console.error('Failed to load face models:', err);
      setModelStatus(MODEL_STATUS.error);
    }
  }, []);

  useEffect(() => {
    loadModels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const computeDescriptor = async () => {
    const video = webcamRef.current?.video;
    if (!video || video.readyState !== 4 || video.videoWidth === 0) return null;

    const result = await faceapi
      .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!result) return null;

    const { box } = result.detection;
    const canvas = document.createElement('canvas');
    const pad = Math.round(Math.max(box.width, box.height) * 0.15);
    const x = Math.max(0, box.x - pad);
    const y = Math.max(0, box.y - pad);
    const w = Math.min(video.videoWidth - x, box.width + pad * 2);
    const h = Math.min(video.videoHeight - y, box.height + pad * 2);
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(video, x, y, w, h, 0, 0, w, h);

    return {
      descriptor: Array.from(result.descriptor),
      photoDataUrl: canvas.toDataURL('image/jpeg', 0.9),
    };
  };

  const uploadPhoto = async (photoDataUrl) => {
    try {
      const file = dataURLtoFile(photoDataUrl, `enrollment_${Date.now()}.jpg`);
      const upload = await uploadClient.uploadFile(file);
      return upload.cdnUrl || '';
    } catch (err) {
      console.error('Enrollment photo upload failed:', err);
      return '';
    }
  };

  const handleCapture = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const capture = await computeDescriptor();
      if (!capture) {
        setError('No face detected. Make sure your face is visible and well lit.');
        return;
      }

      const nextCaptures = [...captures, capture];

      if (nextCaptures.length < 2) {
        setCaptures(nextCaptures);
        return;
      }

      const distance = faceapi.euclideanDistance(
        nextCaptures[0].descriptor,
        nextCaptures[1].descriptor,
      );

      if (distance > ENROLLMENT_SELF_MATCH_THRESHOLD) {
        setCaptures([]);
        setError(
          `The two photos did not match (score ${distance.toFixed(2)}). Please try again with steady lighting and the same angle.`,
        );
        return;
      }

      const photoUrl = await uploadPhoto(nextCaptures[0].photoDataUrl);
      onChange({ descriptor: nextCaptures[0].descriptor, photoUrl });
      setCaptures([]);
    } catch (err) {
      console.error('Enrollment capture failed:', err);
      setError('Could not analyze the camera feed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (modelStatus === MODEL_STATUS.loading) {
    return (
      <Box display="flex" alignItems="center" gap={2} mt={2}>
        <CircularProgress size={20} />
        <Typography variant="body2" color="textSecondary">
          Loading face recognition models…
        </Typography>
      </Box>
    );
  }

  if (modelStatus === MODEL_STATUS.error) {
    return (
      <Alert severity="warning" sx={{ mt: 2 }}>
        Face models could not be loaded. You can still register, but identity
        verification will be unavailable.
        <Box mt={1}>
          <Button size="small" onClick={() => onChange(null)}>
            Continue without face enrollment
          </Button>
        </Box>
      </Alert>
    );
  }

  if (value && value.descriptor && value.descriptor.length > 0) {
    return (
      <Box mt={2}>
        <Alert severity="success" icon={false}>
          <Typography variant="subtitle2" fontWeight={600}>
            Face enrolled successfully.
          </Typography>
          <Typography variant="body2">
            Your face will be used to verify your identity during exams.
          </Typography>
        </Alert>
        <Box mt={1}>
          <Button size="small" variant="outlined" onClick={() => onChange(null)}>
            Re-capture selfie
          </Button>
        </Box>
      </Box>
    );
  }

  return (
    <Box mt={2}>
      <Typography variant="subtitle1" fontWeight={600} component="label" htmlFor="selfie" mb="5px">
        Face Enrollment (required for exams)
      </Typography>
      <Typography variant="caption" color="textSecondary">
        Position your face in the frame and click Capture. You will need two matching captures.
      </Typography>
      <Box
        mt={1}
        sx={{
          position: 'relative',
          width: '100%',
          maxWidth: 320,
          height: 200,
          overflow: 'hidden',
          borderRadius: 1,
          bgcolor: 'action.hover',
        }}
      >
        <Webcam
          ref={webcamRef}
          audio={false}
          muted
          videoConstraints={{ width: 640, height: 480, facingMode: 'user' }}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      </Box>
      <Stack direction="row" spacing={1} mt={1} alignItems="center">
        <Button variant="contained" onClick={handleCapture} disabled={busy}>
          {busy ? 'Analyzing…' : 'Capture'}
        </Button>
        <Typography variant="body2" color="textSecondary">
          {captures.length === 1 ? 'Captured once. Capture again to confirm.' : ''}
        </Typography>
      </Stack>
      {error && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {error}
        </Alert>
      )}
    </Box>
  );
};

export default SelfieEnrollment;
