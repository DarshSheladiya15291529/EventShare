import Room from '../models/Room.js';
import multer from 'multer';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import crypto from 'crypto';
import path from 'path';

// Configure AWS S3
// Configure AWS S3
const s3Client = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  }
});

// Configure multer for file uploads
const upload = multer({
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB max file size
  },
  fileFilter: (req, file, cb) => {
    // Accept all file types
    cb(null, true);
  }
});

// Upload media to room
export const uploadMedia = [
  upload.single('file'),
  async (req, res) => {
    try {
      const { roomId } = req.params;
      const userId = req.user.id;
      
      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded' });
      }
      
      // Find room
      const room = await Room.findById(roomId);
      if (!room) {
        return res.status(404).json({ message: 'Room not found' });
      }
      
      // Check if user is admin
      if (room.admin.toString() !== userId) {
        return res.status(403).json({ message: 'Only admins can upload files' });
      }
      
      // Generate unique filename
      const fileExtension = path.extname(req.file.originalname);
      const uniqueFilename = `${crypto.randomBytes(16).toString('hex')}${fileExtension}`;
      
      // Upload to S3
      // Upload to S3
const params = {
  Bucket: process.env.AWS_S3_BUCKET,
  Key: `rooms/${roomId}/${uniqueFilename}`,
  Body: req.file.buffer,
  ContentType: req.file.mimetype
};

const s3Response = await s3Client.send(new PutObjectCommand(params));
const location = `https://${process.env.AWS_S3_BUCKET}.s3.${process.env.AWS_REGION}.amazonaws.com/${params.Key}`;
      
      // Add file to room
      room.mediaFiles.push({
        filename: uniqueFilename,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
        url: s3Response.Location,
        uploadedBy: userId
      });
      
      await room.save();
      
      // Populate uploadedBy field
      await room.populate('mediaFiles.uploadedBy', 'username email avatar');
      
      // Get the newly added file
      const newFile = room.mediaFiles[room.mediaFiles.length - 1];
      
      res.status(201).json({
        success: true,
        file: newFile
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'Server error' });
    }
  }
];

// Get media file
export const getMedia = async (req, res) => {  try {
    const { roomId, fileId } = req.params;
    const userId = req.user.id;
    
    // Find room
    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }
    
    // Check if user is a member
    if (!room.members.includes(userId)) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    // Find file
    const file = room.mediaFiles.id(fileId);
    if (!file) {
      return res.status(404).json({ message: 'File not found' });
    }
    
    // Get signed URL for S3 object
    // Get signed URL for S3 object
    const params = {
    Bucket: process.env.AWS_S3_BUCKET,
    Key: `rooms/${roomId}/${file.filename}`
    };

    const command = new GetObjectCommand(params);
    const signedUrl = await getSignedUrl(s3Client, command, { expiresIn: 60 });
    
    res.status(200).json({
      success: true,
      file: {
        ...file.toObject(),
        downloadUrl: signedUrl
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Delete media file
export const deleteMedia = async (req, res) => {  
    try {
    const { roomId, fileId } = req.params;
    const userId = req.user.id;
    
    // Find room
    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }
    
    // Check if user is admin
    if (room.admin.toString() !== userId) {
      return res.status(403).json({ message: 'Only admins can delete files' });
    }
    
    // Find file
    const file = room.mediaFiles.id(fileId);
    if (!file) {
      return res.status(404).json({ message: 'File not found' });
    }
    
    // Delete from S3
    const params = {
      Bucket: process.env.AWS_S3_BUCKET,
      Key: `rooms/${roomId}/${file.filename}`
    };
    
    await s3.deleteObject(params).promise();
    
    // Remove file from room
    room.mediaFiles.pull(fileId);
    await room.save();
    
    res.status(200).json({
      success: true,
      message: 'File deleted successfully'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};