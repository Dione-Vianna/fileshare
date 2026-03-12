'use strict';

const { Router } = require('express');
const { requireAuth } = require('../middleware/auth');
const folderController = require('../controllers/folder.controller');

const router = Router();

router.post('/folders', requireAuth, folderController.create);
router.get('/download-folder', requireAuth, folderController.downloadAsZip);

module.exports = router;
