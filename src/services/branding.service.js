// src/services/brandingService.js
import Tenant from '../models/Tenant.js';
import cacheService from './cache.service.js';

class BrandingService {
  /**
   * Get tenant branding
   */
  async getTenantBranding(tenantId) {
    // Check cache first
    const cached = await cacheService.get(`branding:${tenantId}`);
    if (cached) return cached;

    const tenant = await Tenant.findById(tenantId)
      .select('name subdomain logoUrl themeColor customDomain emailTemplateTheme');

    if (!tenant) {
      throw new Error('Tenant not found');
    }

    const branding = {
      name: tenant.name,
      subdomain: tenant.subdomain,
      logoUrl: tenant.logoUrl,
      themeColor: tenant.themeColor,
      customDomain: tenant.customDomain,
      emailTemplateTheme: tenant.emailTemplateTheme,
      fullDomain: tenant.customDomain || `${tenant.subdomain}.yourdomain.com`
    };

    // Cache for 1 hour
    await cacheService.cacheBranding(tenantId, branding);

    return branding;
  }

  /**
   * Update tenant branding
   */
  async updateBranding(tenantId, brandingData) {
    const tenant = await Tenant.findByIdAndUpdate(
      tenantId,
      {
        logoUrl: brandingData.logoUrl,
        themeColor: brandingData.themeColor,
        customDomain: brandingData.customDomain,
        emailTemplateTheme: brandingData.emailTemplateTheme
      },
      { new: true, runValidators: true }
    );

    if (!tenant) {
      throw new Error('Tenant not found');
    }

    // Invalidate cache
    await cacheService.del(`branding:${tenantId}`);
    await cacheService.invalidateTenant(tenantId);

    return {
      name: tenant.name,
      subdomain: tenant.subdomain,
      logoUrl: tenant.logoUrl,
      themeColor: tenant.themeColor,
      customDomain: tenant.customDomain,
      emailTemplateTheme: tenant.emailTemplateTheme
    };
  }

  /**
   * Upload logo (placeholder - implement with actual file upload service)
   */
  async uploadLogo(tenantId, file) {
    // In production, upload to S3/Cloudinary and get URL
    // For now, return a placeholder
    const logoUrl = `https://storage.yourdomain.com/logos/${tenantId}/${file.filename}`;
    
    await Tenant.findByIdAndUpdate(tenantId, { logoUrl });
    await cacheService.del(`branding:${tenantId}`);
    
    return { logoUrl };
  }
}

export default new BrandingService();
