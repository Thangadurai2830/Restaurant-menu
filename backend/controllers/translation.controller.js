const LanguagePack = require('../models/LanguagePack');
const Translation = require('../models/Translation');
const { notifyMenuUpdate } = require('../services/notification.service');

// GET /api/translations/:restaurantId
exports.listTranslationsForRestaurant = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.params.restaurantId;
    const packs = await LanguagePack.find({ restaurantId, isActive: true }).lean();
    const translations = await Translation.find({ restaurantId }).lean();
    res.json({
      success: true,
      languagePacks: packs.map(p => ({ id: p._id, language: p.language, isDefault: p.isDefault })),
      translations,
      count: translations.length,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/translations/auto (placeholder auto-translate)
// Body: { restaurantId, sourceLang, targetLangs: ['es','fr'], entries: [{ key, text }] }
exports.autoTranslate = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.body.restaurantId;
    const { sourceLang = 'en', targetLangs = [], entries = [] } = req.body;
    if (!Array.isArray(targetLangs) || targetLangs.length === 0) {
      return res.status(400).json({ success: false, message: 'targetLangs is required' });
    }
    if (!Array.isArray(entries) || entries.length === 0) {
      return res.status(400).json({ success: false, message: 'entries is required' });
    }

    // No external translation provider configured. Return a deterministic placeholder translation.
    const result = {};
    for (const lang of targetLangs) {
      result[lang] = {};
      for (const e of entries) {
        result[lang][e.key] = `[${lang}] ${e.text}`;
      }
    }
    res.json({ success: true, sourceLang, translations: result, note: 'Auto-translate placeholder (no provider configured).' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/translations/:id (update a translation doc by id)
exports.updateTranslationById = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.body.restaurantId;
    const updated = await Translation.findOneAndUpdate(
      { _id: req.params.id, restaurantId },
      req.body,
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ success: false, message: 'Translation not found' });
    const io = req.app.get('io');
    if (io) notifyMenuUpdate(io, restaurantId, 'translation_updated', { id: updated._id, language: updated.language });
    res.json({ success: true, translation: updated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/translations/export
// Body: { restaurantId, language }
exports.exportLanguagePack = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.body.restaurantId;
    const { language } = req.body;
    if (!language) return res.status(400).json({ success: false, message: 'language is required' });

    const pack = await LanguagePack.findOne({ restaurantId, language, isActive: true });
    const translations = await Translation.find({ restaurantId, language }).lean();
    const packObj = pack ? (pack.translations instanceof Map ? Object.fromEntries(pack.translations) : pack.translations) : {};
    res.json({
      success: true,
      export: {
        restaurantId,
        language,
        languagePack: packObj,
        entityTranslations: translations,
        exportedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/translations/import
// Body: { restaurantId, language, languagePack: {k:v}, entityTranslations: [{entityType, entityId, field, value}] }
exports.importLanguagePack = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.body.restaurantId;
    const { language, languagePack = {}, entityTranslations = [] } = req.body;
    if (!language) return res.status(400).json({ success: false, message: 'language is required' });

    // Upsert language pack
    const pack = await LanguagePack.findOneAndUpdate(
      { restaurantId, language },
      { translations: languagePack, isActive: true },
      { new: true, upsert: true }
    );

    // Upsert entity translations
    let upserted = 0;
    for (const t of entityTranslations || []) {
      if (!t?.entityType || !t?.entityId || !t?.field) continue;
      await Translation.findOneAndUpdate(
        { restaurantId, language, entityType: t.entityType, entityId: t.entityId, field: t.field },
        { value: t.value },
        { upsert: true, new: true }
      );
      upserted += 1;
    }

    const io = req.app.get('io');
    if (io) notifyMenuUpdate(io, restaurantId, 'translations_updated', { language });
    res.json({ success: true, languagePack: { id: pack._id, language: pack.language }, importedEntityTranslations: upserted });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.upsertLanguagePack = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.body.restaurantId;
    const { language, translations, isDefault } = req.body;
    let pack = await LanguagePack.findOne({ restaurantId, language });
    if (pack) {
      if (translations && typeof translations === 'object') {
        pack.translations = new Map([...pack.translations, ...Object.entries(translations)]);
      }
      if (isDefault !== undefined) pack.isDefault = isDefault;
      await pack.save();
    } else {
      pack = await LanguagePack.create({
        restaurantId,
        language,
        translations: translations || {},
        isDefault: !!isDefault,
      });
    }
    const io = req.app.get('io');
    if (io) notifyMenuUpdate(io, restaurantId, 'translations_updated', { language: pack.language });
    res.json({ success: true, languagePack: pack });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getLanguagePack = async (req, res) => {
  try {
    const { restaurantId, language } = req.params;
    const pack = await LanguagePack.findOne({ restaurantId, language, isActive: true });
    if (!pack) return res.status(404).json({ success: false, message: 'Language pack not found' });
    const translations = pack.translations instanceof Map ? Object.fromEntries(pack.translations) : pack.translations;
    res.json({ success: true, languagePack: { ...pack.toObject(), translations } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.listLanguagePacks = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.params.restaurantId;
    const packs = await LanguagePack.find({ restaurantId, isActive: true });
    res.json({ success: true, languagePacks: packs.map(p => ({ id: p._id, language: p.language, isDefault: p.isDefault })) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.upsertTranslation = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.body.restaurantId;
    const { language, entityType, entityId, field, value } = req.body;
    const trans = await Translation.findOneAndUpdate(
      { restaurantId, language, entityType, entityId, field },
      { value },
      { new: true, upsert: true }
    );
    const io = req.app.get('io');
    if (io) notifyMenuUpdate(io, restaurantId, 'translation_updated', { language, entityType, entityId });
    res.json({ success: true, translation: trans });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getTranslationsForEntity = async (req, res) => {
  try {
    const { entityType, entityId } = req.params;
    const restaurantId = req.restaurantId || req.query.restaurantId;
    const list = await Translation.find({ restaurantId, entityType, entityId });
    const byLang = {};
    list.forEach(t => {
      if (!byLang[t.language]) byLang[t.language] = {};
      byLang[t.language][t.field] = t.value;
    });
    res.json({ success: true, translations: byLang });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.bulkUpdateTranslations = async (req, res) => {
  try {
    const restaurantId = req.restaurantId || req.body.restaurantId;
    const { updates } = req.body; // [{ language, entityType, entityId, field, value }]
    const results = [];
    for (const u of updates || []) {
      const t = await Translation.findOneAndUpdate(
        { restaurantId, language: u.language, entityType: u.entityType, entityId: u.entityId, field: u.field },
        { value: u.value },
        { new: true, upsert: true }
      );
      results.push(t);
    }
    const io = req.app.get('io');
    if (io) notifyMenuUpdate(io, restaurantId, 'translations_updated', {});
    res.json({ success: true, updated: results.length, translations: results });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
