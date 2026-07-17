-- MySQL dump 10.13  Distrib 9.7.1, for macos15.7 (arm64)
--
-- Host: localhost    Database: portfolio_db
-- ------------------------------------------------------
-- Server version	9.7.1

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `experience`
--

DROP TABLE IF EXISTS `experience`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `experience` (
  `id` int NOT NULL AUTO_INCREMENT,
  `role` varchar(255) NOT NULL,
  `company` varchar(255) NOT NULL,
  `period` varchar(100) NOT NULL,
  `type` varchar(50) NOT NULL,
  `logo` varchar(10) NOT NULL,
  `color_class` varchar(100) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `experience`
--

LOCK TABLES `experience` WRITE;
/*!40000 ALTER TABLE `experience` DISABLE KEYS */;
INSERT INTO `experience` VALUES (1,'AI Data Scientist Intern','Nasser Centre for Science and Technology','Feb 2026 – May 2026','Internship','🤖','text-accent border-accent/20 bg-accent/10'),(2,'PassLeader','Bahrain Polytechnic','Sep 2024 – May 2026','Academic','🎓','text-cyan-400 border-cyan-500/20 bg-cyan-500/10'),(3,'Registry Intern','Bahrain Polytechnic','Aug 2025 – Dec 2025','Internship','📂','text-amber-400 border-amber-500/20 bg-amber-500/10');
/*!40000 ALTER TABLE `experience` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `experience_bullets`
--

DROP TABLE IF EXISTS `experience_bullets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `experience_bullets` (
  `id` int NOT NULL AUTO_INCREMENT,
  `experience_id` int NOT NULL,
  `bullet_text` text NOT NULL,
  PRIMARY KEY (`id`),
  KEY `experience_id` (`experience_id`),
  CONSTRAINT `experience_bullets_ibfk_1` FOREIGN KEY (`experience_id`) REFERENCES `experience` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `experience_bullets`
--

LOCK TABLES `experience_bullets` WRITE;
/*!40000 ALTER TABLE `experience_bullets` DISABLE KEYS */;
INSERT INTO `experience_bullets` VALUES (1,1,'Customized Odoo ERP modules and workflows to improve core HR, CRM, Purchase, and Finance infrastructure layers.'),(2,1,'Developed data automation pipelines, approval trees, role-based validations, and tailored interface view structures.'),(3,2,'Conducted interactive peer-led technical tutorial sessions to instruct computing students in advanced syntax paradigms.'),(4,2,'Simplified complex technical data logic workflows, database design structures, and modular backend implementation practices.'),(5,3,'Processed and verified high-volume student records within digital tracking databases while ensuring complete relational integrity.'),(6,3,'Maintained automated internal registry validation workflows and securely backed up critical core student ledger files.');
/*!40000 ALTER TABLE `experience_bullets` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `project_images`
--

DROP TABLE IF EXISTS `project_images`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `project_images` (
  `id` int NOT NULL AUTO_INCREMENT,
  `project_id` int DEFAULT NULL,
  `image_url` varchar(255) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `project_id` (`project_id`),
  CONSTRAINT `project_images_ibfk_1` FOREIGN KEY (`project_id`) REFERENCES `projects` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=70 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `project_images`
--

LOCK TABLES `project_images` WRITE;
/*!40000 ALTER TABLE `project_images` DISABLE KEYS */;
INSERT INTO `project_images` VALUES (1,1,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784064898/image1_bn5ovy.png'),(3,1,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784064888/image4_tyfypr.png'),(4,1,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784064888/image2_hcxsrf.png'),(5,3,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784212447/Screenshot_2026-07-16_at_5.29.33_pm_luynxg.png'),(6,3,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784212445/Screenshot_2026-07-16_at_5.29.21_pm_ohkfxz.png'),(7,3,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784212445/Screenshot_2026-07-16_at_5.29.44_pm_grcbp0.png'),(8,3,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784212445/Screenshot_2026-07-16_at_5.29.52_pm_xoixwe.png'),(9,3,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784212446/Screenshot_2026-07-16_at_5.29.58_pm_mbkrlg.png'),(10,3,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784212444/Screenshot_2026-07-16_at_5.30.03_pm_jtatq2.png'),(11,3,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784212445/Screenshot_2026-07-16_at_5.30.44_pm_eajikk.png'),(12,3,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784212446/Screenshot_2026-07-16_at_5.30.54_pm_ocsiss.png'),(13,3,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784212446/Screenshot_2026-07-16_at_5.32.04_pm_zmhjax.png'),(14,4,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784213499/image15_hkc3br.png'),(15,4,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784213499/image14_q6frdg.png'),(16,4,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784213501/image16_g820f8.png'),(17,4,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784213505/image17_zvubit.png'),(18,4,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784213502/image18_qjku0x.png'),(19,4,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784213503/image19_vtnxbw.png'),(20,4,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784213504/image20_fhuaba.png'),(21,4,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784213505/image21_ex1ad3.png'),(22,4,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784213560/image22_xu6gu4.png'),(23,4,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784213614/image23_e7wkot.png'),(24,4,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784213615/image24_zwc7vi.png'),(30,2,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784215074/Screenshot_2026-07-16_at_6.17.08_pm_yd9ihr.png'),(31,2,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784215069/Screenshot_2026-07-16_at_6.12.28_pm_hlxgiy.png'),(32,2,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784215068/Screenshot_2026-07-16_at_6.11.25_pm_l0ub8r.png'),(33,2,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784215069/Screenshot_2026-07-16_at_6.11.57_pm_uhb6vv.png'),(34,2,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784215071/Screenshot_2026-07-16_at_6.13.33_pm_war1ix.png'),(35,2,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784215069/Screenshot_2026-07-16_at_6.12.35_pm_tre1o3.png'),(36,2,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784215072/Screenshot_2026-07-16_at_6.14.17_pm_bqac1e.png'),(37,2,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784215072/Screenshot_2026-07-16_at_6.11.49_pm_fujwyo.png'),(38,2,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784215073/Screenshot_2026-07-16_at_6.14.32_pm_qpoajq.png'),(39,2,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784215074/Screenshot_2026-07-16_at_6.11.07_pm_kox6ao.png'),(40,2,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784215075/Screenshot_2026-07-16_at_6.15.44_pm_sgdpnf.png'),(41,2,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784215076/Screenshot_2026-07-16_at_6.15.32_pm_kexeyn.png'),(42,2,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784215078/Screenshot_2026-07-16_at_6.13.01_pm_nzogle.png'),(43,5,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784222135/Screenshot_2026-07-16_at_8.07.09_pm_edrzut.png'),(44,5,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784222136/Screenshot_2026-07-16_at_8.09.55_pm_q1mjwl.png'),(45,5,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784222136/Screenshot_2026-07-16_at_8.11.12_pm_ifvnde.png'),(46,5,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784222136/Screenshot_2026-07-16_at_8.11.17_pm_nwavqd.png'),(47,5,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784222136/Screenshot_2026-07-16_at_8.10.43_pm_ahd7dy.png'),(48,5,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784222138/Screenshot_2026-07-16_at_8.12.28_pm_y13qeh.png'),(49,5,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784222138/Screenshot_2026-07-16_at_8.12.20_pm_x2b2wg.png'),(50,5,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784222139/Screenshot_2026-07-16_at_8.13.17_pm_wmm0go.png'),(51,5,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784222140/Screenshot_2026-07-16_at_8.12.56_pm_vbk8h7.png'),(55,6,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784223206/Screenshot_2026-07-16_at_8.30.34_pm_yw4smz.png'),(56,6,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784223206/Screenshot_2026-07-16_at_8.30.46_pm_pijd0h.png'),(57,6,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784223206/Screenshot_2026-07-16_at_8.30.41_pm_k64gil.png'),(58,6,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784223207/Screenshot_2026-07-16_at_8.30.53_pm_exc8yb.png'),(59,6,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784223208/Screenshot_2026-07-16_at_8.31.02_pm_bv6zzj.png'),(60,6,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784223208/Screenshot_2026-07-16_at_8.31.12_pm_l74rb8.png'),(61,6,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784223209/Screenshot_2026-07-16_at_8.31.17_pm_qoyo4l.png'),(62,6,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784223210/Screenshot_2026-07-16_at_8.31.22_pm_sjn5rr.png'),(63,6,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784223211/Screenshot_2026-07-16_at_8.31.51_pm_gwtvmj.png'),(64,6,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784223212/Screenshot_2026-07-16_at_8.32.00_pm_ugpewl.png'),(65,6,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784223212/Screenshot_2026-07-16_at_8.32.04_pm_xgrkvu.png'),(66,6,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784223213/Screenshot_2026-07-16_at_8.32.29_pm_ii4cdh.png'),(67,6,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784223214/Screenshot_2026-07-16_at_8.32.34_pm_wciubg.png'),(69,6,'https://res.cloudinary.com/y4x4l9zb/image/upload/v1784223215/Screenshot_2026-07-16_at_8.32.42_pm_y97f6o.png');
/*!40000 ALTER TABLE `project_images` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `project_technologies`
--

DROP TABLE IF EXISTS `project_technologies`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `project_technologies` (
  `project_id` int NOT NULL,
  `technology_id` int NOT NULL,
  PRIMARY KEY (`project_id`,`technology_id`),
  KEY `technology_id` (`technology_id`),
  CONSTRAINT `project_technologies_ibfk_1` FOREIGN KEY (`project_id`) REFERENCES `projects` (`id`) ON DELETE CASCADE,
  CONSTRAINT `project_technologies_ibfk_2` FOREIGN KEY (`technology_id`) REFERENCES `technologies` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `project_technologies`
--

LOCK TABLES `project_technologies` WRITE;
/*!40000 ALTER TABLE `project_technologies` DISABLE KEYS */;
INSERT INTO `project_technologies` VALUES (1,1),(1,2),(1,3),(1,4),(4,4),(1,5),(2,5),(1,6),(1,7),(2,8),(2,9),(2,10),(3,11),(3,12),(6,12),(3,13),(4,14),(4,15),(4,16),(5,17),(5,18),(3,19),(6,19);
/*!40000 ALTER TABLE `project_technologies` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `projects`
--

DROP TABLE IF EXISTS `projects`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `projects` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `description` text,
  `image_url` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `projects`
--

LOCK TABLES `projects` WRITE;
/*!40000 ALTER TABLE `projects` DISABLE KEYS */;
INSERT INTO `projects` VALUES (1,'NCST Odoo System','Customized Odoo ERP modules for HR, CRM, procurement, and finance workflows, including approvals, dashboards, validations, and role-based access.','https://images.cloudinary.com/placeholder-odoo.png'),(2,'SmartHire Academia','A digital recruitment and interview management platform designed for the Bahrain Polytechnic HR department supporting applicant tracking, interview scheduling, and automated OpenAI evaluation.','https://images.cloudinary.com/placeholder-smarthire.png'),(3,'TechRental System','A full-stack web and desktop application for managing equipment rentals with role-based access, rental workflows, and in-app notifications.','https://images.cloudinary.com/placeholder-techrental.png'),(4,'Borrow My Charger','An EV Charging Rental Platform web app connecting EV owners with homeowners renting out private charging points with real-time booking and interactive map integration.','https://images.cloudinary.com/placeholder-ev.png'),(5,'Yalla Event Discovery iOS App','A native iOS mobile application enabling local event discovery, user registration, and event management workflows. Developed with role-based dashboards, personalized suggestion matrices, and secure QR-code ticket generations.','https://images.unsplash.com/photo-1511578314322-379afb476865?w=800&h=500&fit=crop&auto=format'),(6,'Happy Journey Airline Desktop System','A secure, modular desktop reservation engine architecture managing cross-tier airline bookings. Designed with custom singleton structures, multi-role views (Admin, Agency, Traveler), flight routing controls, and real-time ledger updates.','https://images.unsplash.com/photo-1436491865332-7a61a109cc05?w=800&h=500&fit=crop&auto=format');
/*!40000 ALTER TABLE `projects` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `technologies`
--

DROP TABLE IF EXISTS `technologies`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `technologies` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=21 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `technologies`
--

LOCK TABLES `technologies` WRITE;
/*!40000 ALTER TABLE `technologies` DISABLE KEYS */;
INSERT INTO `technologies` VALUES (9,'.NET Core API'),(8,'Angular'),(11,'ASP.NET Core MVC'),(16,'Bootstrap'),(19,'C#'),(6,'Docker'),(13,'EF Core'),(18,'Firebase'),(20,'Java'),(4,'JavaScript'),(15,'MySQL'),(7,'Odoo'),(10,'OpenAI API'),(14,'PHP'),(5,'PostgreSQL'),(1,'Python'),(3,'SCSS'),(12,'SQL Server'),(17,'Swift'),(2,'XML');
/*!40000 ALTER TABLE `technologies` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-07-17 15:28:53
