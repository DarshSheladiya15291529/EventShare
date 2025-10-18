import Room from '../models/Room.js'; // <-- MUST have .js
import QRCode from 'qrcode';
import crypto from 'crypto';

// Generate unique room code
const generateRoomCode = () => {
  return crypto.randomBytes(3).toString('hex').toUpperCase();
};

// Create room
export const createRoom = async (req, res) => {
  try {
    const { name } = req.body;
    const userId = req.user.id;
    
    // Generate unique room code
    let code;
    let codeExists = true;
    
    while (codeExists) {
      code = generateRoomCode();
      codeExists = await Room.findOne({ code });
    }
    
    // Create room
    const room = await Room.create({
      name,
      code,
      admin: userId,
      members: [userId]
    });
    
    // Generate QR code
    const qrCodeData = `${process.env.CLIENT_URL}/join/${code}`;
    const qrCodeDataURL = await QRCode.toDataURL(qrCodeData);
    
    // Populate room with user data
    await room.populate('admin', 'username email avatar');
    
    res.status(201).json({
      success: true,
      room,
      qrCode: qrCodeDataURL
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Join room
export const joinRoom = async (req, res) => {
  try {
    const { code } = req.params;
    const userId = req.user.id;
    
    // Find room
    const room = await Room.findOne({ code, isActive: true });
    if (!room) {
      return res.status(404).json({ message: 'Room not found or expired' });
    }
    
    // Check if user is already a member
    if (room.members.includes(userId)) {
      return res.status(400).json({ message: 'You are already a member of this room' });
    }
    
    // Add user to room
    room.members.push(userId);
    await room.save();
    
    // Populate room with user data
    await room.populate('admin', 'username email avatar');
    
    res.status(200).json({
      success: true,
      room
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get room details
export const getRoom = async (req, res) => {
  try {
    const { roomId } = req.params;
    const userId = req.user.id;
    
    // Find room
    const room = await Room.findById(roomId)
      .populate('admin', 'username email avatar')
      .populate('members', 'username email avatar')
      .populate('mediaFiles.uploadedBy', 'username email avatar');
    
    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }
    
    // Check if user is a member
    if (!room.members.some(member => member._id.toString() === userId)) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    res.status(200).json({
      success: true,
      room
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get user rooms
export const getUserRooms = async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Find rooms where user is a member
    const rooms = await Room.find({ 
      members: userId,
      isActive: true 
    })
      .populate('admin', 'username email avatar')
      .sort({ createdAt: -1 });
    
    res.status(200).json({
      success: true,
      rooms
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Leave room
export const leaveRoom = async (req, res) => {
  try {
    const { roomId } = req.params;
    const userId = req.user.id;
    
    // Find room
    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }
    
    // Check if user is a member
    if (!room.members.includes(userId)) {
      return res.status(400).json({ message: 'You are not a member of this room' });
    }
    
    // Remove user from room
    room.members = room.members.filter(member => member.toString() !== userId);
    
    // If user was admin and there are other members, assign new admin
    if (room.admin.toString() === userId && room.members.length > 0) {
      room.admin = room.members[0];
    }
    
    // If no members left, deactivate room
    if (room.members.length === 0) {
      room.isActive = false;
    }
    
    await room.save();
    
    res.status(200).json({
      success: true,
      message: 'Left room successfully'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};