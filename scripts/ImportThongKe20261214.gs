/**
 * ======================================================================================
 * ROAB LAB - NHẬP DỮ LIỆU THỐNG KÊ THIẾT BỊ (14/12/2026)
 * Nguồn: Thong_ke_thiet_bi_ROAB_Lab.xlsx
 * Cách dùng:
 *   1. Chờ Google Drive Desktop đồng bộ xong thư mục Anh_Linh_Kien_Lab.
 *   2. Mở Roab-Lab Devices -> Extensions -> Apps Script.
 *   3. Tạo file script mới (ví dụ ImportThongKe20261214.gs), dán toàn bộ nội dung file này.
 *   4. Chọn hàm importThongKe20261214 ở thanh công cụ và bấm Run.
 * An toàn khi chạy lại nhiều lần (100% idempotent).
 * ======================================================================================
 */

const IMPORT_20261214_SPREADSHEET_ID = '';
const IMPORT_20261214_SPREADSHEET_NAME = 'Roab-Lab Devices';

const IMPORT_20261214_FOLDER_ID =
  (typeof CONFIG !== 'undefined' && CONFIG.FOLDER_ID)
    ? CONFIG.FOLDER_ID
    : '1TBtzA8MVXcOU_eIVXQvy8Rg0wC0apoJv';

const IMPORT_20261214_EXISTING_INCREMENT_IDS = {
  RPI5: true,
  D435i: true,
  EL05: true,
  XG00: true
};

const IMPORT_20261214_NEW_DEVICES = [
  // --- 15 thiết bị quản lý theo số lượng (quantity) ---
  { device_id: 'STS3215', name: 'Động cơ Feetech STS3215 (12V)', category: 'Động cơ/Driver', tracking_mode: 'quantity', total_quantity: 21, unavailable_quantity: 0, service_status: 'ready', specs_note: '12V Serial Bus Servo', accessories: '', image_file: 'STS3215_golden_image_20261214.jpg', status: 'Trong kho', holder_id: '', holder_name: '', project_tag: '' },
  { device_id: 'STS3215-3120', name: 'Động cơ Feetech STS3215 & 3120 (gộp chưa tách)', category: 'Động cơ/Driver', tracking_mode: 'quantity', total_quantity: 14, unavailable_quantity: 0, service_status: 'ready', specs_note: 'Vũ Thành Vinh kê khai gộp 3215 & 3120 (SL:14) - cần tách chính xác khi kiểm kê', accessories: '', image_file: 'STS3215-3120_golden_image_20261214.jpg', status: 'Trong kho', holder_id: '', holder_name: '', project_tag: '' },
  { device_id: 'STS3250', name: 'Động cơ Feetech STS3250', category: 'Động cơ/Driver', tracking_mode: 'quantity', total_quantity: 11, unavailable_quantity: 0, service_status: 'ready', specs_note: 'Serial Bus Servo', accessories: '', image_file: 'STS3250_golden_image_20261214.jpg', status: 'Trong kho', holder_id: '', holder_name: '', project_tag: '' },
  { device_id: 'FE-URT-1', name: 'Mạch giao tiếp FE-URT-1 USB to TTL (Feetech)', category: 'Mạch giao tiếp', tracking_mode: 'quantity', total_quantity: 10, unavailable_quantity: 0, service_status: 'ready', specs_note: 'USB to TTL/RS485 cho servo Feetech (gồm 4 driver Feetech của Vũ Thành Vinh)', accessories: '', image_file: 'FE-URT-1_golden_image_20261214.jpg', status: 'Trong kho', holder_id: '', holder_name: '', project_tag: '' },
  { device_id: 'BUS-SERVO-A', name: 'Mạch Waveshare Bus Servo Adapter (A) V1.1', category: 'Mạch giao tiếp', tracking_mode: 'quantity', total_quantity: 2, unavailable_quantity: 0, service_status: 'ready', specs_note: 'DC 9~12.6V, USB-C / UART', accessories: '', image_file: 'BUS-SERVO-A_golden_image_20261214.jpg', status: 'Trong kho', holder_id: '', holder_name: '', project_tag: '' },
  { device_id: 'TELEMETRY-915', name: 'Holybro Telemetry Radio 915MHz 100mW', category: 'Mạch giao tiếp', tracking_mode: 'quantity', total_quantity: 3, unavailable_quantity: 0, service_status: 'ready', specs_note: '915MHz 100mW', accessories: '', image_file: '', status: 'Trong kho', holder_id: '', holder_name: '', project_tag: '' },
  { device_id: 'GB1105', name: 'Động cơ SteadyWin GB1105', category: 'Động cơ/Driver', tracking_mode: 'quantity', total_quantity: 2, unavailable_quantity: 0, service_status: 'ready', specs_note: '', accessories: '', image_file: '', status: 'Trong kho', holder_id: '', holder_name: '', project_tag: '' },
  { device_id: 'RS03', name: 'Động cơ RobStride 03', category: 'Động cơ/Driver', tracking_mode: 'quantity', total_quantity: 2, unavailable_quantity: 0, service_status: 'ready', specs_note: '', accessories: '', image_file: 'RS03_golden_image_20261214.jpg', status: 'Trong kho', holder_id: '', holder_name: '', project_tag: '' },
  { device_id: 'ODRIVE-V36', name: 'Mạch điều khiển ODrive v3.6 (24V)', category: 'Động cơ/Driver', tracking_mode: 'quantity', total_quantity: 2, unavailable_quantity: 0, service_status: 'ready', specs_note: '24V Dual Motor Controller', accessories: '', image_file: 'ODRIVE-V36_golden_image_20261214.jpg', status: 'Trong kho', holder_id: '', holder_name: '', project_tag: '' },
  { device_id: 'CANABLE', name: 'Mạch USB to CAN CANable (MKS V2.0)', category: 'Mạch giao tiếp', tracking_mode: 'quantity', total_quantity: 2, unavailable_quantity: 0, service_status: 'ready', specs_note: 'Makerbase MKS CANable V2.0', accessories: '', image_file: 'CANABLE_golden_image_20261214.jpg', status: 'Trong kho', holder_id: '', holder_name: '', project_tag: '' },
  { device_id: 'DP-S2015', name: 'Cảm biến xúc giác Tactile DP-S2015-Elite', category: 'Cảm biến', tracking_mode: 'quantity', total_quantity: 2, unavailable_quantity: 0, service_status: 'ready', specs_note: 'Tactile sensor', accessories: '', image_file: '', status: 'Trong kho', holder_id: '', holder_name: '', project_tag: '' },
  { device_id: 'DIGIT-TAC', name: 'Cảm biến xúc giác Tactile DIGIT', category: 'Cảm biến', tracking_mode: 'quantity', total_quantity: 2, unavailable_quantity: 0, service_status: 'ready', specs_note: 'Vision-based tactile sensor', accessories: '', image_file: 'DIGIT-TAC_golden_image_20261214.jpg', status: 'Trong kho', holder_id: '', holder_name: '', project_tag: '' },
  { device_id: 'PAXINI-L5325', name: 'Cảm biến xúc giác PaXini PX6AX-GEN3-CP-L5325-Omega', category: 'Cảm biến', tracking_mode: 'quantity', total_quantity: 2, unavailable_quantity: 0, service_status: 'ready', specs_note: '6-axis tactile sensor', accessories: '', image_file: 'PAXINI-L5325_golden_image_20261214.jpg', status: 'Trong kho', holder_id: '', holder_name: '', project_tag: '' },
  { device_id: 'SMC-ITV0030', name: 'Van điều áp khí nén SMC ITV0030-2BL', category: 'Thiết bị thí nghiệm', tracking_mode: 'quantity', total_quantity: 2, unavailable_quantity: 0, service_status: 'ready', specs_note: 'Electro-pneumatic regulator', accessories: '', image_file: 'SMC-ITV0030_golden_image_20261214.jpg', status: 'Trong kho', holder_id: '', holder_name: '', project_tag: '' },
  { device_id: 'LA8308', name: 'Động cơ LA8308', category: 'Động cơ/Driver', tracking_mode: 'quantity', total_quantity: 3, unavailable_quantity: 0, service_status: 'ready', specs_note: '', accessories: '', image_file: '', status: 'Trong kho', holder_id: '', holder_name: '', project_tag: '' },

  // --- 25 thiết bị quản lý từng chiếc (individual) ---
  { device_id: 'QUEST3', name: 'Meta Quest 3', category: 'Thiết bị thí nghiệm', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '', accessories: '', image_file: 'QUEST3_golden_image_20261214.jpg', status: 'Đang mượn', holder_id: '20236251', holder_name: 'Vũ Viết Minh', project_tag: 'VLA' },
  { device_id: 'D405', name: 'Camera Intel RealSense D405', category: 'Cảm biến', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '', accessories: 'Dây USB to MicroB', image_file: 'D405_golden_image_20261214.jpg', status: 'Đang mượn', holder_id: '20236251', holder_name: 'Vũ Viết Minh', project_tag: 'VLA' },
  { device_id: 'MINIPC-01', name: 'Mini PC ASUS NUC 13 Pro (NUC13ANHi5)', category: 'MCU/SBC', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: 'Model: RNUC13ANHi500001I, 20V 6A, S/N: S7ARAC010318FG6', accessories: '', image_file: 'MINIPC-01_golden_image_20261214.jpg', status: 'Đang mượn', holder_id: '20236251', holder_name: 'Vũ Viết Minh', project_tag: 'VLA' },
  { device_id: 'PSU-12V400W', name: 'Nguồn tổ ong 12V 400W', category: 'Khác', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '12V - 400W', accessories: '', image_file: 'PSU-12V400W_golden_image_20261214.jpg', status: 'Đang mượn', holder_id: '20236251', holder_name: 'Vũ Viết Minh', project_tag: 'VLA' },
  { device_id: 'PIXHAWK4', name: 'Holybro Pixhawk 4', category: 'MCU/SBC', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '', accessories: '', image_file: '', status: 'Đang mượn', holder_id: '20236319', holder_name: 'Nguyễn Mạnh Thắng', project_tag: 'UAV in Dynamic Environments' },
  { device_id: 'GIM6010-8', name: 'Động cơ SteadyWin GIM6010-8', category: 'Động cơ/Driver', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 1, service_status: 'maintenance', specs_note: 'Hỏng CAN (Nguyễn Minh Tuệ báo 12/2026)', accessories: '', image_file: 'GIM6010-8_golden_image_20261214.jpg', status: 'Đang mượn', holder_id: '20252172M', holder_name: 'Nguyễn Minh Tuệ', project_tag: 'Luận văn thạc sĩ' },
  { device_id: 'RS06', name: 'Động cơ RobStride 06', category: 'Động cơ/Driver', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '', accessories: '', image_file: 'RS06_golden_image_20261214.jpg', status: 'Đang mượn', holder_id: '20252172M', holder_name: 'Nguyễn Minh Tuệ', project_tag: 'Luận văn thạc sĩ' },
  { device_id: 'LIFT-BASE-01', name: 'Đế nâng hạ (Lifting Column)', category: 'Thiết bị thí nghiệm', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '', accessories: '', image_file: 'LIFT-BASE-01_golden_image_20261214.jpg', status: 'Đang mượn', holder_id: '20252172M', holder_name: 'Nguyễn Minh Tuệ', project_tag: 'Luận văn thạc sĩ' },
  { device_id: 'CAN-RS', name: 'Mạch CAN RobStride', category: 'Mạch giao tiếp', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '', accessories: '', image_file: '', status: 'Đang mượn', holder_id: '20252172M', holder_name: 'Nguyễn Minh Tuệ', project_tag: 'Luận văn thạc sĩ' },
  { device_id: 'PSU-24V120W', name: 'Nguồn 24V 120W', category: 'Khác', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '24V - 120W', accessories: '', image_file: 'PSU-24V120W_golden_image_20261214.jpg', status: 'Đang mượn', holder_id: '202418640', holder_name: 'Đỗ Văn Đạt', project_tag: 'Học điều khiển BLDC' },
  { device_id: 'PAXINI-HUB', name: 'PaXini High-Speed Communication Board', category: 'Mạch giao tiếp', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '', accessories: '', image_file: 'PAXINI-HUB_golden_image_20261214.jpg', status: 'Đang mượn', holder_id: '20236263', holder_name: 'Lê Ngọc Nguyên', project_tag: 'Gripper lắp cảm biến xúc giác xoay' },
  { device_id: 'DM4310-GRIP', name: 'Damiao DM4310 Parallel Gripper', category: 'Robot', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '', accessories: '', image_file: '', status: 'Đang mượn', holder_id: '20236263', holder_name: 'Lê Ngọc Nguyên', project_tag: 'Gripper lắp cảm biến xúc giác xoay' },
  { device_id: 'CAM-LAPTOP', name: 'Camera laptop (Webcam)', category: 'Cảm biến', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '', accessories: '', image_file: '', status: 'Đang mượn', holder_id: '20237073', holder_name: 'Vũ Thành Vinh', project_tag: 'Modular biped' },
  { device_id: 'TX12', name: 'Tay cầm điều khiển RadioMaster TX12', category: 'Khác', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '', accessories: '', image_file: '', status: 'Đang mượn', holder_id: '20237073', holder_name: 'Vũ Thành Vinh', project_tag: 'Modular biped' },
  { device_id: 'RX-TX12', name: 'Receiver cho tay cầm TX12', category: 'Mạch giao tiếp', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '', accessories: '', image_file: '', status: 'Đang mượn', holder_id: '20237073', holder_name: 'Vũ Thành Vinh', project_tag: 'Modular biped' },
  { device_id: 'RPLIDAR-A1M8', name: 'Lidar 2D RPLIDAR A1M8', category: 'Cảm biến', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '', accessories: '', image_file: 'RPLIDAR-A1M8_golden_image_20261214.jpg', status: 'Đang mượn', holder_id: '20236307', holder_name: 'Nguyễn Hà Sơn', project_tag: 'AMR' },
  { device_id: 'VIVE-TRACKER', name: 'Bộ HTC Vive Tracker', category: 'Cảm biến', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '', accessories: '', image_file: 'VIVE-TRACKER_golden_image_20261214.jpg', status: 'Đang mượn', holder_id: '20236307', holder_name: 'Nguyễn Hà Sơn', project_tag: 'AMR' },
  { device_id: 'CAM2', name: 'Raspberry Pi Camera Module v2', category: 'Cảm biến', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '', accessories: '', image_file: 'CAM2_golden_image_20261214.jpg', status: 'Đang mượn', holder_id: '20236348', holder_name: 'Nguyễn Thanh Trường', project_tag: 'Vision-based Tactile Sensor' },
  { device_id: 'RPI5-4G', name: 'Raspberry Pi 5 (RAM 4GB)', category: 'MCU/SBC', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '4GB RAM', accessories: '', image_file: 'RPI5-4G_golden_image_20261214.jpg', status: 'Đang mượn', holder_id: '20226346', holder_name: 'Đinh Văn Huy', project_tag: 'Smart Warehouse Inventory Robot' },
  { device_id: 'TEENSY40', name: 'Bo mạch Teensy 4.0', category: 'MCU/SBC', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '', accessories: '', image_file: '', status: 'Đang mượn', holder_id: '20252118M', holder_name: 'Phạm Đức Vinh', project_tag: 'Thống kê thiết bị đang cầm' },
  { device_id: 'STEP-57HSE', name: 'Động cơ bước 57HSE1.5N', category: 'Động cơ/Driver', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '', accessories: '', image_file: '', status: 'Đang mượn', holder_id: '20252118M', holder_name: 'Phạm Đức Vinh', project_tag: 'Thống kê thiết bị đang cầm' },
  { device_id: 'UAV-X500V2', name: 'Combo khung Holybro X500 V2 + ESC + Motor', category: 'Robot', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '', accessories: 'Khung X500 V2, 4 ESC, 4 Motor Holybro', image_file: 'UAV-X500V2_golden_image_20261214.jpg', status: 'Đang mượn', holder_id: '20236973', holder_name: 'Vũ Tiến Đạt', project_tag: 'Autonomous UAV in GNSS-Denied Environment' },
  { device_id: 'PIXHAWK6X', name: 'Holybro Pixhawk 6X', category: 'MCU/SBC', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '', accessories: '', image_file: '', status: 'Đang mượn', holder_id: '20236973', holder_name: 'Vũ Tiến Đạt', project_tag: 'Autonomous UAV in GNSS-Denied Environment' },
  { device_id: 'PIN-OVONIC-4S', name: 'Pin LiPo Ovonic 6200mAh 4S', category: 'Khác', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '4S1P 14.8V 90C 91.76Wh XT60', accessories: '', image_file: 'PIN-OVONIC-4S_golden_image_20261214.jpg', status: 'Đang mượn', holder_id: '20236973', holder_name: 'Vũ Tiến Đạt', project_tag: 'Autonomous UAV in GNSS-Denied Environment' },
  { device_id: 'UNITREE-M01', name: 'Động cơ Unitree', category: 'Động cơ/Driver', tracking_mode: 'individual', total_quantity: 1, unavailable_quantity: 0, service_status: 'ready', specs_note: '', accessories: '', image_file: '', status: 'Đang mượn', holder_id: '20236232', holder_name: 'Đỗ Tiến Mạnh', project_tag: 'Thống kê thiết bị đang cầm' }
];

const IMPORT_20261214_LOANS = [
  // 4 thiết bị quantity đã có sẵn (+9 RPI5, +2 D435i, +2 EL05, +2 XG00)
  { device_id: 'RPI5', user_id: '20236319', user_name: 'Nguyễn Mạnh Thắng', quantity: 1, purpose: 'UAV in Dynamic Environments' },
  { device_id: 'RPI5', user_id: '20237073', user_name: 'Vũ Thành Vinh', quantity: 2, purpose: 'Modular biped' },
  { device_id: 'RPI5', user_id: '20236307', user_name: 'Nguyễn Hà Sơn', quantity: 2, purpose: 'AMR' },
  { device_id: 'RPI5', user_id: '20236348', user_name: 'Nguyễn Thanh Trường', quantity: 1, purpose: 'Vision-based Tactile Sensor' },
  { device_id: 'RPI5', user_id: '20237021', user_name: 'Lê Đức Minh', quantity: 1, purpose: 'Thống kê thiết bị đang cầm' },
  { device_id: 'RPI5', user_id: '20236104', user_name: 'Nguyễn Tiến Đạt', quantity: 1, purpose: 'AMR' },
  { device_id: 'RPI5', user_id: '20236232', user_name: 'Đỗ Tiến Mạnh', quantity: 1, purpose: 'Thống kê thiết bị đang cầm' },
  { device_id: 'D435i', user_id: '20236307', user_name: 'Nguyễn Hà Sơn', quantity: 1, purpose: 'AMR' },
  { device_id: 'D435i', user_id: '20236272', user_name: 'Chu Thái Phong', quantity: 1, purpose: 'Teleop cánh tay phục hồi chức năng' },
  { device_id: 'EL05', user_id: '202418640', user_name: 'Đỗ Văn Đạt', quantity: 1, purpose: 'Học điều khiển BLDC' },
  { device_id: 'EL05', user_id: '20236272', user_name: 'Chu Thái Phong', quantity: 1, purpose: 'Teleop cánh tay phục hồi chức năng' },
  { device_id: 'XG00', user_id: '20236104', user_name: 'Nguyễn Tiến Đạt', quantity: 2, purpose: 'AMR' },

  // 15 thiết bị quantity mới
  { device_id: 'STS3215', user_id: '202417580', user_name: 'Nguyễn Tuấn Trọng', quantity: 5, purpose: 'Gripper' },
  { device_id: 'STS3215', user_id: '20236251', user_name: 'Vũ Viết Minh', quantity: 5, purpose: 'VLA' },
  { device_id: 'STS3215', user_id: '20252172M', user_name: 'Nguyễn Minh Tuệ', quantity: 1, purpose: 'Luận văn thạc sĩ' },
  { device_id: 'STS3215', user_id: '20236263', user_name: 'Lê Ngọc Nguyên', quantity: 2, purpose: 'Gripper lắp cảm biến xúc giác xoay' },
  { device_id: 'STS3215', user_id: '202417285', user_name: 'Nguyễn Doãn Quang Anh', quantity: 1, purpose: 'Thống kê thiết bị đang cầm' },
  { device_id: 'STS3215', user_id: '20236307', user_name: 'Nguyễn Hà Sơn', quantity: 7, purpose: 'AMR' },

  { device_id: 'STS3215-3120', user_id: '20237073', user_name: 'Vũ Thành Vinh', quantity: 14, purpose: 'Modular biped' },

  { device_id: 'STS3250', user_id: '20236251', user_name: 'Vũ Viết Minh', quantity: 2, purpose: 'VLA' },
  { device_id: 'STS3250', user_id: '20236263', user_name: 'Lê Ngọc Nguyên', quantity: 1, purpose: 'Gripper lắp cảm biến xúc giác xoay' },
  { device_id: 'STS3250', user_id: '20237073', user_name: 'Vũ Thành Vinh', quantity: 2, purpose: 'Modular biped' },
  { device_id: 'STS3250', user_id: '202417405', user_name: 'Phạm Trung Hiếu', quantity: 2, purpose: 'Drone' },
  { device_id: 'STS3250', user_id: '202417285', user_name: 'Nguyễn Doãn Quang Anh', quantity: 1, purpose: 'Thống kê thiết bị đang cầm' },
  { device_id: 'STS3250', user_id: '20236272', user_name: 'Chu Thái Phong', quantity: 3, purpose: 'Teleop cánh tay phục hồi chức năng' },

  { device_id: 'FE-URT-1', user_id: '202417580', user_name: 'Nguyễn Tuấn Trọng', quantity: 1, purpose: 'Gripper' },
  { device_id: 'FE-URT-1', user_id: '20236251', user_name: 'Vũ Viết Minh', quantity: 1, purpose: 'VLA' },
  { device_id: 'FE-URT-1', user_id: '20252172M', user_name: 'Nguyễn Minh Tuệ', quantity: 1, purpose: 'Luận văn thạc sĩ' },
  { device_id: 'FE-URT-1', user_id: '20236263', user_name: 'Lê Ngọc Nguyên', quantity: 1, purpose: 'Gripper lắp cảm biến xúc giác xoay' },
  { device_id: 'FE-URT-1', user_id: '20237073', user_name: 'Vũ Thành Vinh', quantity: 4, purpose: 'Modular biped' },
  { device_id: 'FE-URT-1', user_id: '202417285', user_name: 'Nguyễn Doãn Quang Anh', quantity: 1, purpose: 'Thống kê thiết bị đang cầm' },
  { device_id: 'FE-URT-1', user_id: '20236272', user_name: 'Chu Thái Phong', quantity: 1, purpose: 'Teleop cánh tay phục hồi chức năng' },

  { device_id: 'BUS-SERVO-A', user_id: '20236307', user_name: 'Nguyễn Hà Sơn', quantity: 2, purpose: 'AMR' },

  { device_id: 'TELEMETRY-915', user_id: '20236319', user_name: 'Nguyễn Mạnh Thắng', quantity: 2, purpose: 'UAV in Dynamic Environments' },
  { device_id: 'TELEMETRY-915', user_id: '20236973', user_name: 'Vũ Tiến Đạt', quantity: 1, purpose: 'Autonomous UAV in GNSS-Denied Environment' },

  { device_id: 'GB1105', user_id: '20252172M', user_name: 'Nguyễn Minh Tuệ', quantity: 2, purpose: 'Luận văn thạc sĩ' },
  { device_id: 'RS03', user_id: '20252172M', user_name: 'Nguyễn Minh Tuệ', quantity: 2, purpose: 'Luận văn thạc sĩ' },

  { device_id: 'ODRIVE-V36', user_id: '20252172M', user_name: 'Nguyễn Minh Tuệ', quantity: 1, purpose: 'Luận văn thạc sĩ' },
  { device_id: 'ODRIVE-V36', user_id: '20236232', user_name: 'Đỗ Tiến Mạnh', quantity: 1, purpose: 'Thống kê thiết bị đang cầm' },

  { device_id: 'CANABLE', user_id: '20252172M', user_name: 'Nguyễn Minh Tuệ', quantity: 1, purpose: 'Luận văn thạc sĩ' },
  { device_id: 'CANABLE', user_id: '202418640', user_name: 'Đỗ Văn Đạt', quantity: 1, purpose: 'Học điều khiển BLDC' },

  { device_id: 'DP-S2015', user_id: '20252172M', user_name: 'Nguyễn Minh Tuệ', quantity: 2, purpose: 'Luận văn thạc sĩ' },
  { device_id: 'DIGIT-TAC', user_id: '20252172M', user_name: 'Nguyễn Minh Tuệ', quantity: 2, purpose: 'Luận văn thạc sĩ' },
  { device_id: 'PAXINI-L5325', user_id: '20236263', user_name: 'Lê Ngọc Nguyên', quantity: 2, purpose: 'Gripper lắp cảm biến xúc giác xoay' },
  { device_id: 'SMC-ITV0030', user_id: '20236348', user_name: 'Nguyễn Thanh Trường', quantity: 2, purpose: 'Vision-based Tactile Sensor' },
  { device_id: 'LA8308', user_id: '20236232', user_name: 'Đỗ Tiến Mạnh', quantity: 3, purpose: 'Thống kê thiết bị đang cầm' }
];

function imp20261214_text(value) {
  const s = String(value == null ? '' : value);
  return /^[\s\u0000-\u001f]*[=+@-]/.test(s) || s.startsWith("'") ? "'" + s : s;
}

function imp20261214_appendTextRow(sheet, values, textCols) {
  const rowIndex = sheet.getLastRow() + 1;
  if (Array.isArray(textCols) && textCols.length) {
    textCols.forEach(col => {
      const r = sheet.getRange(rowIndex, col, 1, 1);
      if (typeof r.setNumberFormat === 'function') r.setNumberFormat('@');
    });
  }
  sheet.appendRow(values.map(imp20261214_text));
  return rowIndex;
}

function imp20261214_resolveGoldenImages(neededFiles) {
  const folder = DriveApp.getFolderById(IMPORT_20261214_FOLDER_ID);
  const byName = {};
  const it = folder.getFiles();
  while (it.hasNext()) {
    const file = it.next();
    byName[file.getName()] = file;
  }
  const urls = {};
  const missingImages = [];
  Object.keys(neededFiles).forEach(fileName => {
    const file = byName[fileName];
    if (!file) {
      missingImages.push(fileName);
      return;
    }
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (err) {
      Logger.log('Cảnh báo setSharing cho ' + fileName + ': ' + err.toString());
    }
    urls[fileName] = 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w1200';
  });
  return { urls, missingImages };
}

function imp20261214_openSpreadsheet() {
  const explicitId = String(IMPORT_20261214_SPREADSHEET_ID || '').trim();
  if (explicitId) {
    return SpreadsheetApp.openById(explicitId);
  }
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) {
    return active;
  }
  const files = DriveApp.getFilesByName(IMPORT_20261214_SPREADSHEET_NAME);
  const matches = [];
  while (files.hasNext()) {
    const file = files.next();
    if (!file.isTrashed() && file.getMimeType() === 'application/vnd.google-apps.spreadsheet') {
      matches.push(file);
    }
  }
  if (matches.length === 1) {
    Logger.log('Mở tự động Spreadsheet "' + IMPORT_20261214_SPREADSHEET_NAME + '" (ID: ' + matches[0].getId() + ')');
    return SpreadsheetApp.openById(matches[0].getId());
  }
  throw new Error(
    'Không tìm thấy Active Spreadsheet (có thể bạn đang chạy trong dự án Apps Script độc lập). ' +
    'Hãy mở từ Google Sheets qua Extensions -> Apps Script, hoặc dán ID của "Roab-Lab Devices" vào IMPORT_20261214_SPREADSHEET_ID. ' +
    '(Tìm thấy ' + matches.length + ' file trùng tên "' + IMPORT_20261214_SPREADSHEET_NAME + '")'
  );
}

function importThongKe20261214() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = imp20261214_openSpreadsheet();
    const devSheet = ss.getSheetByName('Devices');
    const userSheet = ss.getSheetByName('Users');
    const loanSheet = ss.getSheetByName('Loans');
    const logSheet = ss.getSheetByName('Logs');
    if (!devSheet || !userSheet || !loanSheet || !logSheet) {
      throw new Error('Thiếu một trong các sheet Devices, Users, Loans, Logs.');
    }

    const devValues = devSheet.getDataRange().getValues();
    const devHeaders = devValues[0] || [];
    if (devHeaders[13] !== 'usage_mode' || devHeaders[25] !== 'afternoon_end') {
      throw new Error('Sheet Devices chưa nâng cấp schema v2 (cột N-Z). Hãy chạy hàm upgradeInventorySchema() trước.');
    }

    const neededFiles = {};
    IMPORT_20261214_NEW_DEVICES.forEach(d => {
      if (d.image_file) neededFiles[d.image_file] = true;
    });
    const imageLookup = imp20261214_resolveGoldenImages(neededFiles);
    const nowStr = Utilities.formatDate(new Date(), 'GMT+7', 'yyyy-MM-dd HH:mm:ss');
    const nowIso = new Date().toISOString();

    // 1. Bổ sung Đỗ Văn Đạt (202418640) vào Users nếu chưa có
    let addedUsers = 0;
    const userValues = userSheet.getDataRange().getValues();
    const hasDat = userValues.slice(1).some(r => String(r[0] || '').trim().toLowerCase() === '202418640');
    if (!hasDat) {
      imp20261214_appendTextRow(userSheet, ['202418640', '', 'Đỗ Văn Đạt', '0914519738', 'STUDENT', 'K69'], [1, 4]);
      addedUsers++;
    }

    // 2. Lập bản đồ Devices hiện tại (case-insensitive)
    const devRowByKey = {};
    for (let r = 1; r < devValues.length; r++) {
      const key = String(devValues[r][0] || '').trim().toLowerCase();
      if (key) devRowByKey[key] = { rowIndex: r + 1, row: devValues[r] };
    }

    // 3. Thêm 40 thiết bị mới (hoặc điền bù golden_image nếu đã có nhưng trống ảnh)
    let addedDevices = 0;
    let linkedImages = 0;
    const newlyAddedIndividualDevices = [];

    IMPORT_20261214_NEW_DEVICES.forEach(d => {
      const key = d.device_id.toLowerCase();
      const imgUrl = d.image_file ? (imageLookup.urls[d.image_file] || '') : '';
      const existing = devRowByKey[key];
      if (existing) {
        const currentImg = String(existing.row[5] || '').trim();
        if (!currentImg && imgUrl) {
          devSheet.getRange(existing.rowIndex, 6).setValue(imp20261214_text(imgUrl));
          linkedImages++;
        }
        return;
      }

      const row26 = [
        d.device_id,
        d.name,
        d.category,
        'Chưa xác định',
        d.accessories || '',
        imgUrl,
        d.specs_note || '',
        '',
        d.status,
        d.holder_id || '',
        d.holder_name || '',
        d.project_tag || '',
        nowStr,
        'portable',
        d.tracking_mode,
        d.total_quantity,
        d.unavailable_quantity,
        d.service_status,
        '08:00',
        '18:00',
        240,
        0,
        '08:00',
        '12:00',
        '13:00',
        '17:00'
      ];
      const insertedRow = imp20261214_appendTextRow(devSheet, row26, [19, 20, 23, 24, 25, 26]);
      devRowByKey[key] = { rowIndex: insertedRow, row: row26 };
      addedDevices++;
      if (imgUrl) linkedImages++;
      if (d.tracking_mode === 'individual') newlyAddedIndividualDevices.push(d);
    });

    // 4. Thêm 46 phiếu mượn vào Loans (idempotent theo request_id) + cộng dồn SL cho 4 thiết bị cũ
    const loanValues = loanSheet.getDataRange().getValues();
    const existingRequestIds = {};
    for (let r = 1; r < loanValues.length; r++) {
      const reqId = String(loanValues[r][8] || '').trim();
      if (reqId) existingRequestIds[reqId] = true;
    }

    let addedLoans = 0;
    const addedQtyByExisting = {};
    IMPORT_20261214_LOANS.forEach(l => {
      const requestId = 'IMP20261214_' + l.device_id + '_' + l.user_id;
      if (existingRequestIds[requestId]) return;

      const loanId = 'LN-IMP-' + l.device_id + '-' + l.user_id;
      imp20261214_appendTextRow(loanSheet, [
        loanId,
        l.device_id,
        l.user_id,
        l.user_name,
        l.quantity,
        l.purpose,
        'Nhập từ bảng thống kê thiết bị ROAB Lab (14/12/2026)',
        nowIso,
        requestId,
        requestId
      ]);
      existingRequestIds[requestId] = true;
      addedLoans++;

      if (IMPORT_20261214_EXISTING_INCREMENT_IDS[l.device_id]) {
        addedQtyByExisting[l.device_id] = (addedQtyByExisting[l.device_id] || 0) + l.quantity;
      }
    });

    const updatedExistingDevices = {};
    Object.keys(addedQtyByExisting).forEach(devId => {
      const entry = devRowByKey[devId.toLowerCase()];
      if (!entry) return;
      const oldQty = Number(entry.row[15]) || 0;
      const newQty = oldQty + addedQtyByExisting[devId];
      devSheet.getRange(entry.rowIndex, 16).setValue(imp20261214_text(newQty));
      devSheet.getRange(entry.rowIndex, 13).setValue(imp20261214_text(nowStr));
      updatedExistingDevices[devId] = { oldQty, added: addedQtyByExisting[devId], newQty };
    });

    // 5. Ghi Logs cho 25 thiết bị individual mới và 1 log tổng hợp
    const logValues = logSheet.getDataRange().getValues();
    const existingTxIds = {};
    for (let r = 1; r < logValues.length; r++) {
      const txId = String(logValues[r][1] || '').trim();
      if (txId) existingTxIds[txId] = true;
    }

    newlyAddedIndividualDevices.forEach(d => {
      const txId = 'IMP20261214-' + d.device_id;
      if (existingTxIds[txId]) return;
      imp20261214_appendTextRow(logSheet, [
        nowStr,
        txId,
        d.holder_name + ' (' + d.holder_id + ')',
        'Mượn mới',
        d.device_id,
        d.project_tag,
        d.accessories || '',
        '',
        'Nhập từ bảng thống kê thiết bị ROAB Lab (14/12/2026)',
        '',
        '',
        'Không cần duyệt',
        'Hệ thống',
        ''
      ]);
      existingTxIds[txId] = true;
    });

    if (addedUsers > 0 || addedDevices > 0 || addedLoans > 0) {
      imp20261214_appendTextRow(logSheet, [
        nowStr,
        'ADMIN-IMP20261214',
        'Admin Lab',
        '[Admin] Nhập thống kê thiết bị',
        '40 thiết bị mới, 4 thiết bị cập nhật SL',
        '',
        '',
        '',
        'Tổng hợp từ Thong_ke_thiet_bi_ROAB_Lab.xlsx: +' + addedUsers + ' user, +' + addedDevices + ' thiết bị, +' + addedLoans + ' phiếu mượn',
        '',
        '',
        'Đã ghi nhận',
        'Admin Lab',
        'Nhập thống kê 14/12/2026'
      ]);
    }

    const summary = {
      success: true,
      addedUsers,
      addedDevices,
      updatedExistingDevices,
      addedLoans,
      linkedImages,
      missingImages: imageLookup.missingImages
    };
    Logger.log(JSON.stringify(summary, null, 2));
    return summary;
  } finally {
    SpreadsheetApp.flush();
    lock.releaseLock();
  }
}

function syncGoldenImages20261214() {
  return importThongKe20261214();
}
