/**
 * Data Discovery Coordinator & Registry
 */

const mysqlParser = require('./mysql');
const postgresqlParser = require('./postgresql');
const mssqlParser = require('./mssql');
const oracleParser = require('./oracle');
const mariadbParser = require('./mariadb');
const mapper = require('./mapper');

const PARSER_REGISTRY = {
  'MYSQL': mysqlParser,
  'POSTGRESQL': postgresqlParser,
  'POSTGRES': postgresqlParser,
  'MSSQL': mssqlParser,
  'SQLSERVER': mssqlParser,
  'ORACLE': oracleParser,
  'MARIADB': mariadbParser
};

function runDiscovery(schemaRaw, dbType, catalogueData) {
  if (typeof schemaRaw !== 'string' || !schemaRaw.trim()) {
    throw new Error('Database schema content cannot be empty.');
  }
  
  if (typeof dbType !== 'string' || !dbType.trim()) {
    throw new Error('Database engine type must be specified.');
  }

  const normalizedDb = dbType.toUpperCase().trim();
  const parser = PARSER_REGISTRY[normalizedDb];

  if (!parser) {
    throw new Error(`Unsupported database engine: ${dbType}. Supported types: MySQL, PostgreSQL, MSSQL, Oracle, MariaDB.`);
  }

  // 1. Run local schema parsing to extract table metadata
  const parsedColumns = parser.parse(schemaRaw);

  // 2. Perform intelligent compliance classification and mapping
  const mappedResults = mapper.mapColumns(parsedColumns, catalogueData);

  return mappedResults;
}

module.exports = { runDiscovery };
