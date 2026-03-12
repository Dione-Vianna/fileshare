'use strict';

const { Router } = require('express');
const { requireAuth } = require('../middleware/auth');
const fileController = require('../controllers/file.controller');

const router = Router();

router.get('/files', requireAuth, fileController.list);
router.get('/download/*', requireAuth, fileController.download);
router.delete('/files/*', requireAuth, fileController.remove);

module.exports = router;
