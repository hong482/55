import { Address } from './Address';
import { Compensation } from './Compensation';
import { Order } from './Order';
import { OrderStatusLog } from './OrderStatusLog';
import { OrderTrack } from './OrderTrack';
import { Payment } from './Payment';
import { PricingConfig } from './PricingConfig';
import { Refund } from './Refund';
import { Review } from './Review';
import { Rider } from './Rider';
import { RiderCertification } from './RiderCertification';
import { RiderIncome } from './RiderIncome';
import { RiderPenalty } from './RiderPenalty';
import { RiderViolation } from './RiderViolation';
import { Ticket } from './Ticket';
import { User } from './User';
import { WorkbenchAccount } from './WorkbenchAccount';
import { WorkbenchLog } from './WorkbenchLog';

User.hasMany(Address, { foreignKey: 'userId', as: 'addresses' });
Address.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(Order, { foreignKey: 'userId', as: 'orders' });
Order.belongsTo(User, { foreignKey: 'userId', as: 'user' });

Order.hasMany(OrderStatusLog, { foreignKey: 'orderId', as: 'statusLogs' });
OrderStatusLog.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });

Order.hasMany(Payment, { foreignKey: 'orderId', as: 'payments' });
Payment.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });

User.hasOne(Rider, { foreignKey: 'userId', as: 'riderProfile' });
Rider.belongsTo(User, { foreignKey: 'userId', as: 'user' });

Rider.hasMany(RiderCertification, { foreignKey: 'riderId', as: 'certifications' });
RiderCertification.belongsTo(Rider, { foreignKey: 'riderId', as: 'rider' });

Order.hasMany(OrderTrack, { foreignKey: 'orderId', as: 'tracks' });
OrderTrack.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });

Rider.hasMany(RiderIncome, { foreignKey: 'riderId', as: 'incomes' });
RiderIncome.belongsTo(Rider, { foreignKey: 'riderId', as: 'rider' });
Order.hasOne(RiderIncome, { foreignKey: 'orderId', as: 'income' });
RiderIncome.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });

Order.hasOne(Refund, { foreignKey: 'orderId', as: 'refund' });
Refund.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });

Order.hasOne(Review, { foreignKey: 'orderId', as: 'review' });
Review.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });
User.hasMany(Review, { foreignKey: 'userId', as: 'reviews' });
Review.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Rider.hasMany(Review, { foreignKey: 'riderId', as: 'reviews' });
Review.belongsTo(Rider, { foreignKey: 'riderId', as: 'rider' });

Order.hasMany(Ticket, { foreignKey: 'orderId', as: 'tickets' });
Ticket.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });
User.hasMany(Ticket, { foreignKey: 'userId', as: 'tickets' });
Ticket.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Rider.hasMany(Ticket, { foreignKey: 'riderId', as: 'tickets' });
Ticket.belongsTo(Rider, { foreignKey: 'riderId', as: 'rider' });

User.hasMany(Compensation, { foreignKey: 'userId', as: 'compensations' });
Compensation.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Order.belongsTo(Compensation, { foreignKey: 'couponId', as: 'coupon' });
Compensation.belongsTo(Order, { foreignKey: 'orderId', as: 'sourceOrder' });
Ticket.hasMany(Compensation, { foreignKey: 'sourceTicketId', as: 'compensations' });
Compensation.belongsTo(Ticket, { foreignKey: 'sourceTicketId', as: 'sourceTicket' });

Rider.hasMany(RiderViolation, { foreignKey: 'riderId', as: 'violations' });
RiderViolation.belongsTo(Rider, { foreignKey: 'riderId', as: 'rider' });
Order.hasMany(RiderViolation, { foreignKey: 'orderId', as: 'violations' });
RiderViolation.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });

Rider.hasMany(RiderPenalty, { foreignKey: 'riderId', as: 'penalties' });
RiderPenalty.belongsTo(Rider, { foreignKey: 'riderId', as: 'rider' });

export {
  Address,
  Compensation,
  Order,
  OrderStatusLog,
  OrderTrack,
  Payment,
  PricingConfig,
  Refund,
  Review,
  Rider,
  RiderCertification,
  RiderIncome,
  RiderPenalty,
  RiderViolation,
  Ticket,
  User,
  WorkbenchAccount,
  WorkbenchLog,
};
