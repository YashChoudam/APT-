const express = require('express');
const router = express.Router();
const Order = require('../models/Order');
const logger = require('../utils/logger');

router.get('/health', (req, res) => {
  logger.info('Health check endpoint requested');
  res.status(200).json({
    success: true,
    message: 'Server running'
  });
});

router.get('/api/orders', async (req, res, next) => {
  try {
    logger.info('API Request - GET /api/orders (Fetching orders)');
    const orders = await Order.find().sort({ updated_at: -1 });
    res.status(200).json({
      success: true,
      count: orders.length,
      data: orders
    });
  } catch (error) {
    logger.error('Failed to retrieve orders list', error);
    next(error);
  }
});

router.post('/api/orders', async (req, res, next) => {
  try {
    logger.info('API Request - POST /api/orders (Creating order)');
    const { customer_name, product_name, status } = req.body;

    if (!customer_name || !customer_name.trim()) {
      res.status(400);
      throw new Error('Customer Name is required');
    }
    if (!product_name || !product_name.trim()) {
      res.status(400);
      throw new Error('Product Name is required');
    }

    const order = new Order({
      customer_name: customer_name.trim(),
      product_name: product_name.trim(),
      status: status || 'pending'
    });

    const newOrder = await order.save();
    logger.info(`Successfully created order ID: ${newOrder._id}`);
    
    res.status(201).json({
      success: true,
      data: newOrder
    });
  } catch (error) {
    logger.error('Failed to create order', error);
    next(error);
  }
});

router.put('/api/orders/:id', async (req, res, next) => {
  try {
    logger.info(`API Request - PUT /api/orders/${req.params.id} (Updating order)`);
    const { customer_name, product_name, status } = req.body;

    if (customer_name !== undefined && !customer_name.trim()) {
      res.status(400);
      throw new Error('Customer Name cannot be updated to empty string');
    }
    if (product_name !== undefined && !product_name.trim()) {
      res.status(400);
      throw new Error('Product Name cannot be updated to empty string');
    }

    const updatedOrder = await Order.findByIdAndUpdate(
      req.params.id,
      { 
        customer_name: customer_name ? customer_name.trim() : undefined, 
        product_name: product_name ? product_name.trim() : undefined, 
        status 
      },
      { new: true, runValidators: true }
    );

    if (!updatedOrder) {
      res.status(404);
      throw new Error(`Order with ID ${req.params.id} not found`);
    }

    logger.info(`Successfully updated order ID: ${updatedOrder._id}`);
    res.status(200).json({
      success: true,
      data: updatedOrder
    });
  } catch (error) {
    logger.error(`Failed to update order ID: ${req.params.id}`, error);
    next(error);
  }
});

router.delete('/api/orders/:id', async (req, res, next) => {
  try {
    logger.info(`API Request - DELETE /api/orders/${req.params.id} (Deleting order)`);
    const deletedOrder = await Order.findByIdAndDelete(req.params.id);

    if (!deletedOrder) {
      res.status(404);
      throw new Error(`Order with ID ${req.params.id} not found`);
    }

    logger.info(`Successfully deleted order ID: ${deletedOrder._id}`);
    res.status(200).json({
      success: true,
      message: 'Order deleted successfully'
    });
  } catch (error) {
    logger.error(`Failed to delete order ID: ${req.params.id}`, error);
    next(error);
  }
});

module.exports = router;
