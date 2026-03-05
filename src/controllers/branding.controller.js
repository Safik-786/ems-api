
// src/controllers/brandingController.js
import brandingService from '../services/branding.service.js';

class BrandingController {
  /**
   * Get tenant branding
   */
  async getBranding(req, res) {
    try {
      const tenantId = req.tenant?._id || req.params.tenantId;

      if (!tenantId) {
        return res.status(400).json({
          success: false,
          message: 'Tenant context required',
          errors: []
        });
      }

      const branding = await brandingService.getTenantBranding(tenantId);

      res.status(200).json({
        success: true,
        message: 'Branding retrieved successfully',
        data: { branding }
      });
    } catch (error) {
      console.error('Get branding error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve branding',
        errors: [error.message]
      });
    }
  }

  /**
   * Update tenant branding
   */
  async updateBranding(req, res) {
    try {
      const tenantId = req.tenant?._id || req.params.tenantId;

      if (!tenantId) {
        return res.status(400).json({
          success: false,
          message: 'Tenant context required',
          errors: []
        });
      }

      const branding = await brandingService.updateBranding(
        tenantId,
        req.body
      );

      res.status(200).json({
        success: true,
        message: 'Branding updated successfully',
        data: { branding }
      });
    } catch (error) {
      console.error('Update branding error:', error);
      res.status(400).json({
        success: false,
        message: 'Failed to update branding',
        errors: [error.message]
      });
    }
  }

  /**
   * Upload logo
   */
  async uploadLogo(req, res) {
    try {
      const tenantId = req.tenant?._id || req.params.tenantId;

      if (!tenantId) {
        return res.status(400).json({
          success: false,
          message: 'Tenant context required',
          errors: []
        });
      }

      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'No file uploaded',
          errors: []
        });
      }

      const result = await brandingService.uploadLogo(tenantId, req.file);

      res.status(200).json({
        success: true,
        message: 'Logo uploaded successfully',
        data: result
      });
    } catch (error) {
      console.error('Upload logo error:', error);
      res.status(400).json({
        success: false,
        message: 'Failed to upload logo',
        errors: [error.message]
      });
    }
  }
}

export default new BrandingController();




// // src/controllers/brandingController.js
// import brandingService from '../services/brandingService.js';

// class BrandingController {
//   /**
//    * Get tenant branding
//    */
//   async getBranding(req, res) {
//     try {
//       const tenantId = req.tenant?._id || req.params.tenantId;

//       if (!tenantId) {
//         return res.status(400).json({
//           success: false,
//           message: 'Tenant context required',
//           errors: []
//         });
//       }

//       const branding = await brandingService.getTenantBranding(tenantId);

//       res.status(200).json({
//         success: true,
//         message: 'Branding retrieved successfully',
//         data: { branding }
//       });
//     } catch (error) {
//       console.error('Get branding error:', error);
//       res.status(500).json({
//         success: false,
//         message: 'Failed to retrieve branding',
//         errors: [error.message]
//       });
//     }
//   }

//   /**
//    * Update tenant branding
//    */
//   async updateBranding(req, res) {
//     try {
//       const tenantId = req.tenant?._id || req.params.tenantId;

//       if (!tenantId) {
//         return res.status(400).json({
//           success: false,
//           message: 'Tenant context required',
//           errors: []
//         });
//       }

//       const branding = await brandingService.updateBranding(
//         tenantId,
//         req.body
//       );

//       res.status(200).json({
//         success: true,
//         message: 'Branding updated successfully',
//         data: { branding }
//       });
//     } catch (error) {
//       console.error('Update branding error:', error);
//       res.status(400).json({
//         success: false,
//         message: 'Failed to update branding',
//         errors: [error.message]
//       });
//     }
//   }

//   /**
//    * Upload logo
//    */
//   async uploadLogo(req, res) {
//     try {
//       const tenantId = req.tenant?._id || req.params.tenantId;

//       if (!tenantId) {
//         return res.status(400).json({
//           success: false,
//           message: 'Tenant context required',
//           errors: []
//         });
//       }

//       if (!req.file) {
//         return res.status(400).json({
//           success: false,
//           message: 'No file uploaded',
//           errors: []
//         });
//       }

//       const result = await brandingService.uploadLogo(tenantId, req.file);

//       res.status(200).json({
//         success: true,
//         message: 'Logo uploaded successfully',
//         data: result
//       });
//     } catch (error) {
//       console.error('Upload logo error:', error);
//       res.status(400).json({
//         success: false,
//         message: 'Failed to upload logo',
//         errors: [error.message]
//       });
//     }
//   }
// }

// export default new BrandingController();