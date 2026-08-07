import React from 'react';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from '../../components/shared/DashboardCard';
import CheatingTable from './components/CheatingTable';

const ExamLogPage = () => {
  return (
    <PageContainer title="Exam Logs" description="Review proctoring violations recorded during exams">
      <DashboardCard title="Exam Logs" subtitle="Monitor cheating flags and captured screenshots per exam">
        <CheatingTable />
      </DashboardCard>
    </PageContainer>
  );
};

export default ExamLogPage;
