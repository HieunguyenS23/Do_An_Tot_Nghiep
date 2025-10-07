// material
import { alpha, styled } from "@mui/material/styles";
import { Card, Typography } from "@mui/material";
// utils
import { fShortenNumber } from "../../../utils/formatNumber";
// component
import Iconify from "../../../components/Iconify";
import React, { useState, useEffect } from "react";
import { getTotalNewUserDay } from "../../../../../services/userService";
import { FormattedMessage } from 'react-intl';
import { useSelector } from "react-redux";
import NewUsersModal from "./modals/NewUsersModal";

// ----------------------------------------------------------------------

const RootStyle = styled(Card)(({ theme }) => ({
  boxShadow: "none",
  textAlign: "center",
  padding: theme.spacing(5, 0),
  color: theme.palette.info.darker,
  backgroundColor: theme.palette.info.lighter,
  cursor: "pointer",
  transition: "transform 0.3s",
  "&:hover": {
    transform: "translateY(-5px)",
    boxShadow: theme.shadows[10],
  },
}));

const IconWrapperStyle = styled("div")(({ theme }) => ({
  margin: "auto",
  display: "flex",
  borderRadius: "50%",
  alignItems: "center",
  width: theme.spacing(8),
  height: theme.spacing(8),
  justifyContent: "center",
  marginBottom: theme.spacing(3),
  color: theme.palette.info.dark,
  backgroundImage: `linear-gradient(135deg, ${alpha(
    theme.palette.info.dark,
    0
  )} 0%, ${alpha(theme.palette.info.dark, 0.24)} 100%)`,
}));

// ----------------------------------------------------------------------

const TOTAL = 1352831;

export default function AppNewUsers() {
  const [totalNewUserDay, setTotalNewUserDay] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const language = useSelector(state => state.app.language);

  useEffect(() => {
    let fetchTotalNewUserDay = async () => {
      let res = await getTotalNewUserDay();
      if (res && res.errCode === 0) {
        let total = res.data.totalNewUserDay;
        if (total) {
          setTotalNewUserDay(total);
        }
      }
    };
    fetchTotalNewUserDay();
  }, []);

  const toggleModal = () => {
    setIsModalOpen(!isModalOpen);
  };

  return (
    <>
      <RootStyle onClick={toggleModal}>
        <IconWrapperStyle>
          <Iconify icon="carbon:user-follow" width={24} height={24} />
        </IconWrapperStyle>
        <Typography variant="h3">{fShortenNumber(totalNewUserDay)}</Typography>
        <Typography variant="subtitle2" sx={{ opacity: 0.72 }}>
            <FormattedMessage id={"admin-dashboard.dashboard.new-users"} />
        </Typography>
      </RootStyle>

      <NewUsersModal
        isOpen={isModalOpen}
        toggle={toggleModal}
        language={language}
      />
    </>
  );
}
