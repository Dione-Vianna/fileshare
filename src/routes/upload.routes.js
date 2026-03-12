'use strict';

const { Router } = require('express');
const { requireAuth } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const uploadController = require('../controllers/upload.controller');

const router = Router();

router.post('/upload', requireAuth, upload.array('files', 50), uploadController.upload);

module.exports = router;
