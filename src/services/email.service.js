/**
 * Email Service
 * Handles email sending with HTML templates for invoices, confirmations, and notifications
 */

import nodemailer from 'nodemailer';
import logger from '../config/logger.js';
import { errors } from '../middleware/errorHandler.js';

// Email configuration from environment variables
const smtpConfig = {
  host: process.env.SMTP_HOST || 'localhost',
  port: parseInt(process.env.SMTP_PORT || '587', 10),
  secure: process.env.SMTP_SECURE === 'true', // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASSWORD || '',
  },
};

const fromEmail = process.env.SMTP_FROM_EMAIL || 'noreply@sera-shop.com';
const fromName = process.env.SMTP_FROM_NAME || 'Sera Shop';

// Create transporter
let transporter = null;

/**
 * Initialize email transporter
 * Called once to set up the SMTP connection
 */
const initializeTransporter = () => {
  if (!transporter) {
    transporter = nodemailer.createTransport(smtpConfig);

    // Verify connection configuration validity
    transporter.verify((error, success) => {
      if (error) {
        logger.error('SMTP connection verification failed', {
          error: error.message,
          smtpHost: smtpConfig.host,
        });
      } else {
        logger.info('SMTP connection verified successfully', {
          smtpHost: smtpConfig.host,
        });
      }
    });
  }

  return transporter;
};

/**
 * Send email with specified template
 * Internal helper function
 *
 * @param {string} to - Recipient email
 * @param {string} subject - Email subject
 * @param {string} htmlContent - HTML email content
 * @param {string} textContent - Plain text fallback
 * @returns {Promise<Object>} Email send result
 * @throws {Error} If email sending fails
 */
const sendEmail = async (to, subject, htmlContent, textContent) => {
  try {
    const mailer = initializeTransporter();

    if (!smtpConfig.auth.user || !smtpConfig.auth.pass) {
      logger.warn('SMTP credentials not configured, skipping email send', {
        to,
        subject,
      });

      // In development, don't throw error if credentials missing
      if (process.env.NODE_ENV === 'production') {
        throw errors.internalServer('Email service not configured');
      }

      return {
        messageId: 'mock-' + Date.now(),
        status: 'skipped',
        reason: 'SMTP credentials not configured',
      };
    }

    const mailOptions = {
      from: `${fromName} <${fromEmail}>`,
      to,
      subject,
      html: htmlContent,
      text: textContent,
    };

    const result = await mailer.sendMail(mailOptions);

    logger.info('Email sent successfully', {
      messageId: result.messageId,
      to,
      subject,
    });

    return {
      messageId: result.messageId,
      status: 'sent',
    };
  } catch (error) {
    logger.error('Failed to send email', {
      to,
      subject,
      error: error.message,
    });

    throw error;
  }
};

/**
 * Format currency for display
 * @param {number} amount - Amount to format
 * @returns {string} Formatted currency
 */
const formatCurrency = (amount) => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
};

/**
 * Format date for display
 * @param {Date} date - Date to format
 * @returns {string} Formatted date
 */
const formatDate = (date) => {
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

/**
 * Send invoice email with order details
 * Includes itemized list, total amount, and order information
 *
 * @param {Object} order - Order object
 * @param {string} order.id - Order ID
 * @param {string} order.total_amount - Total amount
 * @param {string} order.createdAt - Order creation date
 * @param {Array} order.items - Order items
 * @param {string} userEmail - Recipient email
 * @param {string} userName - Recipient name
 * @returns {Promise<Object>} Email send result
 */
export const sendInvoice = async (order, userEmail, userName) => {
  try {
    // Calculate items total for display
    let itemsHtml = '';

    if (order.items && Array.isArray(order.items)) {
      itemsHtml = order.items
        .map(
          (item) => `
        <tr>
          <td style="padding: 12px; border-bottom: 1px solid #e0e0e0;">
            ${item.product?.name || 'Product'}
          </td>
          <td style="padding: 12px; border-bottom: 1px solid #e0e0e0; text-align: center;">
            ${item.quantity}
          </td>
          <td style="padding: 12px; border-bottom: 1px solid #e0e0e0; text-align: right;">
            ${formatCurrency(item.unit_price)}
          </td>
          <td style="padding: 12px; border-bottom: 1px solid #e0e0e0; text-align: right;">
            ${formatCurrency(parseFloat(item.unit_price) * item.quantity)}
          </td>
        </tr>
      `
        )
        .join('');
    }

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8">
          <style>
            body {
              font-family: Arial, sans-serif;
              color: #333;
              line-height: 1.6;
            }
            .container {
              max-width: 600px;
              margin: 0 auto;
              border: 1px solid #e0e0e0;
              border-radius: 8px;
              overflow: hidden;
            }
            .header {
              background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
              color: white;
              padding: 30px;
              text-align: center;
            }
            .header h1 {
              margin: 0;
              font-size: 28px;
            }
            .content {
              padding: 30px;
            }
            .order-info {
              background: #f5f5f5;
              padding: 15px;
              border-radius: 5px;
              margin-bottom: 20px;
            }
            .order-info p {
              margin: 5px 0;
            }
            table {
              width: 100%;
              margin: 20px 0;
              border-collapse: collapse;
            }
            table th {
              background: #f5f5f5;
              padding: 12px;
              text-align: left;
              border-bottom: 2px solid #e0e0e0;
              font-weight: bold;
            }
            .total-row {
              background: #f9f9f9;
              font-size: 18px;
              font-weight: bold;
            }
            .total-row td {
              padding: 15px 12px;
              text-align: right;
            }
            .footer {
              background: #f5f5f5;
              padding: 20px;
              text-align: center;
              font-size: 12px;
              color: #666;
            }
            .btn {
              display: inline-block;
              background: #667eea;
              color: white;
              padding: 12px 24px;
              text-decoration: none;
              border-radius: 5px;
              margin-top: 15px;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Invoice</h1>
            </div>
            <div class="content">
              <p>Dear ${userName},</p>
              <p>Thank you for your order! Here's your invoice.</p>

              <div class="order-info">
                <p><strong>Order Number:</strong> ${order.id.substring(0, 12)}</p>
                <p><strong>Order Date:</strong> ${formatDate(order.createdAt)}</p>
                <p><strong>Status:</strong> <span style="color: #667eea; font-weight: bold;">${order.status || 'Pending'}</span></p>
              </div>

              <h3>Order Items</h3>
              <table>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th style="text-align: center;">Quantity</th>
                    <th style="text-align: right;">Unit Price</th>
                    <th style="text-align: right;">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  ${itemsHtml}
                  <tr class="total-row">
                    <td colspan="3">Total Amount:</td>
                    <td>${formatCurrency(order.total_amount)}</td>
                  </tr>
                </tbody>
              </table>

              <p>If you have any questions about your order, please don't hesitate to contact us.</p>

              <a href="${process.env.APP_URL || 'https://sera-shop.com'}/orders/${order.id}" class="btn">
                View Order Details
              </a>
            </div>
            <div class="footer">
              <p>&copy; 2024 ${fromName}. All rights reserved.</p>
              <p>This is an automated email, please do not reply directly.</p>
            </div>
          </div>
        </body>
      </html>
    `;

    const textContent = `
Invoice

Order Number: ${order.id.substring(0, 12)}
Order Date: ${formatDate(order.createdAt)}
Status: ${order.status || 'Pending'}

Order Items:
${order.items?.map((item) => `- ${item.product?.name || 'Product'}: ${item.quantity} x ${formatCurrency(item.unit_price)} = ${formatCurrency(parseFloat(item.unit_price) * item.quantity)}`).join('\n') || 'No items'}

Total Amount: ${formatCurrency(order.total_amount)}

Thank you for your order!
    `;

    return sendEmail(
      userEmail,
      `Invoice for Order #${order.id.substring(0, 12)}`,
      htmlContent,
      textContent
    );
  } catch (error) {
    logger.error('Failed to send invoice email', {
      orderId: order.id,
      userEmail,
      error: error.message,
    });

    throw error;
  }
};

/**
 * Send order confirmation email
 * Notifies user that their order has been received and is being processed
 *
 * @param {Object} order - Order object
 * @param {string} userEmail - Recipient email
 * @param {string} userName - Recipient name
 * @returns {Promise<Object>} Email send result
 */
export const sendOrderConfirmation = async (order, userEmail, userName) => {
  try {
    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8">
          <style>
            body {
              font-family: Arial, sans-serif;
              color: #333;
              line-height: 1.6;
            }
            .container {
              max-width: 600px;
              margin: 0 auto;
              border: 1px solid #e0e0e0;
              border-radius: 8px;
              overflow: hidden;
            }
            .header {
              background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
              color: white;
              padding: 30px;
              text-align: center;
            }
            .header h1 {
              margin: 0;
              font-size: 28px;
            }
            .content {
              padding: 30px;
            }
            .success-message {
              background: #e8f5e9;
              border-left: 4px solid #4caf50;
              padding: 15px;
              margin: 20px 0;
              border-radius: 4px;
            }
            .success-message p {
              color: #2e7d32;
              margin: 0;
              font-weight: bold;
            }
            .order-summary {
              background: #f5f5f5;
              padding: 20px;
              border-radius: 5px;
              margin: 20px 0;
            }
            .summary-item {
              display: flex;
              justify-content: space-between;
              padding: 8px 0;
              border-bottom: 1px solid #e0e0e0;
            }
            .summary-item:last-child {
              border-bottom: none;
            }
            .summary-item.total {
              font-weight: bold;
              font-size: 16px;
              color: #667eea;
              border-top: 2px solid #e0e0e0;
              padding-top: 10px;
              margin-top: 10px;
            }
            .btn {
              display: inline-block;
              background: #667eea;
              color: white;
              padding: 12px 24px;
              text-decoration: none;
              border-radius: 5px;
              margin-top: 15px;
            }
            .footer {
              background: #f5f5f5;
              padding: 20px;
              text-align: center;
              font-size: 12px;
              color: #666;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Order Confirmed! ✓</h1>
            </div>
            <div class="content">
              <p>Hi ${userName},</p>

              <div class="success-message">
                <p>Your order has been successfully received and is being processed.</p>
              </div>

              <div class="order-summary">
                <h3 style="margin-top: 0;">Order Summary</h3>
                <div class="summary-item">
                  <span>Order Number:</span>
                  <strong>${order.id.substring(0, 12)}</strong>
                </div>
                <div class="summary-item">
                  <span>Order Date:</span>
                  <strong>${formatDate(order.createdAt)}</strong>
                </div>
                <div class="summary-item">
                  <span>Number of Items:</span>
                  <strong>${order.items?.length || 0}</strong>
                </div>
                <div class="summary-item total">
                  <span>Order Total:</span>
                  <span>${formatCurrency(order.total_amount)}</span>
                </div>
              </div>

              <p>You'll receive a shipping notification once your order has been dispatched. You can track your order status anytime from your account.</p>

              <h3>What's Next?</h3>
              <ul>
                <li>We'll prepare your order for shipment</li>
                <li>You'll receive a shipping confirmation email</li>
                <li>Track your package using the provided tracking number</li>
              </ul>

              <a href="${process.env.APP_URL || 'https://sera-shop.com'}/orders/${order.id}" class="btn">
                Track Your Order
              </a>

              <p style="margin-top: 30px;">If you have any questions, feel free to contact our support team.</p>
              <p>Thank you for shopping with us!</p>
            </div>
            <div class="footer">
              <p>&copy; 2024 ${fromName}. All rights reserved.</p>
              <p>This is an automated email, please do not reply directly.</p>
            </div>
          </div>
        </body>
      </html>
    `;

    const textContent = `
Order Confirmed!

Hi ${userName},

Your order has been successfully received and is being processed.

Order Summary:
- Order Number: ${order.id.substring(0, 12)}
- Order Date: ${formatDate(order.createdAt)}
- Number of Items: ${order.items?.length || 0}
- Order Total: ${formatCurrency(order.total_amount)}

You'll receive a shipping notification once your order has been dispatched.

Thank you for shopping with us!
    `;

    return sendEmail(
      userEmail,
      `Order Confirmation - Order #${order.id.substring(0, 12)}`,
      htmlContent,
      textContent
    );
  } catch (error) {
    logger.error('Failed to send order confirmation email', {
      orderId: order.id,
      userEmail,
      error: error.message,
    });

    throw error;
  }
};

/**
 * Send generic notification email
 * Flexible template for various notification types
 *
 * @param {string} email - Recipient email
 * @param {string} subject - Email subject
 * @param {string} message - Email message
 * @param {Object} options - Additional options
 * @param {string} options.title - Email title
 * @param {string} options.actionText - Call-to-action button text
 * @param {string} options.actionUrl - Call-to-action button URL
 * @returns {Promise<Object>} Email send result
 */
export const sendNotificationEmail = async (
  email,
  subject,
  message,
  options = {}
) => {
  try {
    const {
      title = 'Notification',
      actionText = null,
      actionUrl = null,
    } = options;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8">
          <style>
            body {
              font-family: Arial, sans-serif;
              color: #333;
              line-height: 1.6;
            }
            .container {
              max-width: 600px;
              margin: 0 auto;
              border: 1px solid #e0e0e0;
              border-radius: 8px;
              overflow: hidden;
            }
            .header {
              background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
              color: white;
              padding: 30px;
              text-align: center;
            }
            .header h1 {
              margin: 0;
              font-size: 28px;
            }
            .content {
              padding: 30px;
            }
            .message {
              background: #f5f5f5;
              padding: 20px;
              border-radius: 5px;
              margin: 20px 0;
              border-left: 4px solid #667eea;
            }
            .btn {
              display: inline-block;
              background: #667eea;
              color: white;
              padding: 12px 24px;
              text-decoration: none;
              border-radius: 5px;
              margin-top: 15px;
            }
            .footer {
              background: #f5f5f5;
              padding: 20px;
              text-align: center;
              font-size: 12px;
              color: #666;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>${title}</h1>
            </div>
            <div class="content">
              <div class="message">
                ${message}
              </div>
              ${actionText && actionUrl ? `<a href="${actionUrl}" class="btn">${actionText}</a>` : ''}
            </div>
            <div class="footer">
              <p>&copy; 2024 ${fromName}. All rights reserved.</p>
              <p>This is an automated email, please do not reply directly.</p>
            </div>
          </div>
        </body>
      </html>
    `;

    return sendEmail(email, subject, htmlContent, message);
  } catch (error) {
    logger.error('Failed to send notification email', {
      email,
      subject,
      error: error.message,
    });

    throw error;
  }
};

export default {
  sendInvoice,
  sendOrderConfirmation,
  sendNotificationEmail,
};
